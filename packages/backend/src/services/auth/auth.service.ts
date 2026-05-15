import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';

import { redis } from '../../config/redis';
import { User } from '../../models/User';
import { AppError } from '../../types/errors';
import { LockoutService } from './lockout.service';

const BCRYPT_COST = 12;
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const OTP_TTL_SECONDS = 10 * 60; // 10 minutes
const RESET_OTP_TTL_SECONDS = 15 * 60; // 15 minutes

// ── Zod schemas ───────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  email: z.string().email('Invalid email').optional(),
  phoneNumber: z.string().min(1, 'Phone number is required').optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  displayName: z.string().min(1, 'Display name is required'),
}).refine((d) => d.email || d.phoneNumber, {
  message: 'Either email or phone number is required',
  path: ['email'],
});

const LoginSchema = z.object({
  email: z.string().optional(),
  phoneNumber: z.string().optional(),
  password: z.string().min(1, 'Password is required'),
}).refine((d) => d.email || d.phoneNumber, {
  message: 'Either email or phone number is required',
  path: ['email'],
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function getPrivateKey(): string {
  return Buffer.from(process.env.JWT_PRIVATE_KEY || '', 'base64').toString();
}

function getPublicKey(): string {
  return Buffer.from(process.env.JWT_PUBLIC_KEY || '', 'base64').toString();
}

function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function issueTokenPair(userId: string, role: string): Promise<{ accessToken: string; refreshToken: string }> {
  const jti = uuidv4();
  const privateKey = getPrivateKey();

  const accessToken = jwt.sign(
    { id: userId, role, jti },
    privateKey,
    { algorithm: 'RS256', expiresIn: ACCESS_TOKEN_TTL },
  );

  const refreshToken = uuidv4();
  await redis.setex(`session:${refreshToken}`, REFRESH_TOKEN_TTL_SECONDS, userId);
  await redis.sadd(`user:sessions:${userId}`, refreshToken);

  return { accessToken, refreshToken };
}

// ── Auth Service ──────────────────────────────────────────────────────────────

export const AuthService = {
  async register(data: unknown): Promise<{ userId: string }> {
    const parsed = RegisterSchema.safeParse(data);
    if (!parsed.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        fields[key] = [...(fields[key] || []), issue.message];
      }
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', fields);
    }

    const { username, email, phoneNumber, password, displayName } = parsed.data;

    // Check duplicates
    const existingQuery: Record<string, unknown>[] = [{ username }];
    if (email) existingQuery.push({ email });
    if (phoneNumber) existingQuery.push({ phoneNumber });

    const existing = await User.findOne({ $or: existingQuery });
    if (existing) {
      if (existing.username === username) {
        throw new AppError('Username already taken', 409, 'DUPLICATE_USERNAME');
      }
      if (email && existing.email === email) {
        throw new AppError('Email already registered', 409, 'DUPLICATE_EMAIL');
      }
      throw new AppError('Phone number already registered', 409, 'DUPLICATE_PHONE');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    const user = await User.create({
      username,
      email,
      phoneNumber,
      passwordHash,
      displayName,
      publicKey: '',
    });

    const userId = (user._id as { toString(): string }).toString();

    // Generate and store OTP
    const otp = generateOTP();
    await redis.setex(`otp:${userId}`, OTP_TTL_SECONDS, otp);

    // Stub: send OTP
    console.log(`[Auth] OTP for user ${userId}: ${otp}`);

    return { userId };
  },

  async verifyOTP(userId: string, otp: string): Promise<void> {
    const stored = await redis.get(`otp:${userId}`);
    if (!stored) {
      throw new AppError('OTP expired or not found', 400, 'OTP_EXPIRED');
    }
    if (stored !== otp) {
      throw new AppError('Invalid OTP', 400, 'OTP_INVALID');
    }

    await User.findByIdAndUpdate(userId, { isVerified: true });
    await redis.del(`otp:${userId}`);
  },

  async login(credentials: unknown): Promise<{ accessToken: string; refreshToken: string }> {
    const parsed = LoginSchema.safeParse(credentials);
    if (!parsed.success) {
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR');
    }

    const { email, phoneNumber, password } = parsed.data;

    const query = email ? { email } : { phoneNumber };
    const user = await User.findOne(query);
    if (!user) {
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    const userId = (user._id as { toString(): string }).toString();

    // Check lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError('Account temporarily locked', 423, 'ACCOUNT_LOCKED');
    }

    // Check suspension
    if (user.isSuspended) {
      throw new AppError('Account suspended', 403, 'ACCOUNT_SUSPENDED');
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      await LockoutService.recordFailedAttempt(userId);
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    await LockoutService.clearFailedAttempts(userId);

    const role = (user as unknown as { role?: string }).role || 'user';
    return issueTokenPair(userId, role);
  },

  async logout(userId: string, accessToken: string, refreshToken: string): Promise<void> {
    // Delete refresh token from Redis
    await redis.del(`session:${refreshToken}`);
    await redis.srem(`user:sessions:${userId}`, refreshToken);

    // Blocklist the access token JTI
    try {
      const publicKey = getPublicKey();
      const decoded = jwt.verify(accessToken, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload;
      if (decoded.jti && decoded.exp) {
        const remainingTTL = decoded.exp - Math.floor(Date.now() / 1000);
        if (remainingTTL > 0) {
          await redis.setex(`blocklist:${decoded.jti}`, remainingTTL, '1');
        }
      }
    } catch {
      // Token may already be expired — that's fine
    }
  },

  async refreshToken(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    const userId = await redis.get(`session:${token}`);
    if (!userId) {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Delete old token (rotation)
    await redis.del(`session:${token}`);
    await redis.srem(`user:sessions:${userId}`, token);

    const user = await User.findById(userId);
    const role = (user as unknown as { role?: string } | null)?.role || 'user';

    return issueTokenPair(userId, role);
  },

  async requestPasswordReset(contact: string): Promise<void> {
    const user = await User.findOne({
      $or: [{ email: contact }, { phoneNumber: contact }],
    });
    if (!user) {
      // Don't reveal whether user exists
      return;
    }

    const userId = (user._id as { toString(): string }).toString();
    const otp = generateOTP();
    await redis.setex(`reset:${userId}`, RESET_OTP_TTL_SECONDS, otp);

    // Stub: send reset OTP
    console.log(`[Auth] Password reset OTP for user ${userId}: ${otp}`);
  },

  async resetPassword(userId: string, otp: string, newPassword: string): Promise<void> {
    if (newPassword.length < 8) {
      throw new AppError('Password must be at least 8 characters', 400, 'VALIDATION_ERROR');
    }

    const stored = await redis.get(`reset:${userId}`);
    if (!stored) {
      throw new AppError('Reset OTP expired or not found', 400, 'OTP_EXPIRED');
    }
    if (stored !== otp) {
      throw new AppError('Invalid OTP', 400, 'OTP_INVALID');
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    // Check not same as current password
    const isSame = await bcrypt.compare(newPassword, user.passwordHash);
    if (isSame) {
      throw new AppError('New password must differ from current password', 400, 'SAME_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    await User.findByIdAndUpdate(userId, { passwordHash });
    await redis.del(`reset:${userId}`);

    // Invalidate all sessions
    const sessions = await redis.smembers(`user:sessions:${userId}`);
    for (const session of sessions) {
      await redis.del(`session:${session}`);
    }
    await redis.del(`user:sessions:${userId}`);
  },
};
