import { redis } from '../../config/redis';
import { User } from '../../models/User';

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60; // 15 minutes
const LOCKOUT_DURATION_MS = 30 * 60 * 1000; // 30 minutes

export const LockoutService = {
  async recordFailedAttempt(userId: string): Promise<void> {
    const key = `loginAttempts:${userId}`;
    const attempts = await redis.incr(key);

    // Set expiry on first increment
    if (attempts === 1) {
      await redis.expire(key, WINDOW_SECONDS);
    }

    if (attempts >= MAX_ATTEMPTS) {
      const lockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
      await User.findByIdAndUpdate(userId, { lockedUntil });
    }
  },

  async clearFailedAttempts(userId: string): Promise<void> {
    const key = `loginAttempts:${userId}`;
    await redis.del(key);
    await User.findByIdAndUpdate(userId, { loginAttempts: 0, lockedUntil: null });
  },
};
