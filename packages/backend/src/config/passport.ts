import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';

import { User } from '../models/User';
import { AuthService } from '../services/auth/auth.service';

export function configurePassport(): void {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID || '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
        callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/auth/oauth/google/callback',
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          const providerId = profile.id;

          // Find existing user by OAuth provider ID
          let user = await User.findOne({
            'oauthProviders.provider': 'google',
            'oauthProviders.providerId': providerId,
          });

          if (!user && email) {
            // Try to find by email
            user = await User.findOne({ email });
          }

          if (!user) {
            // Create new user
            user = await User.create({
              username: `google_${providerId}`,
              email,
              passwordHash: 'oauth_no_password',
              displayName: profile.displayName || profile.id,
              publicKey: '',
              isVerified: true,
              oauthProviders: [{ provider: 'google', providerId, email: email || '' }],
            });
          } else if (!user.oauthProviders.some((p) => p.provider === 'google' && p.providerId === providerId)) {
            user.oauthProviders.push({ provider: 'google', providerId, email: email || '' });
            await user.save();
          }

          const userId = (user._id as { toString(): string }).toString();
          const tokenPair = await AuthService.refreshToken('').catch(async () => {
            // Issue fresh tokens directly
            const { redis } = await import('../config/redis');
            const jwt = await import('jsonwebtoken');
            const { v4: uuidv4 } = await import('uuid');

            const jti = uuidv4();
            const privateKey = Buffer.from(process.env.JWT_PRIVATE_KEY || '', 'base64').toString();
            const accessToken = jwt.default.sign(
              { id: userId, role: 'user', jti },
              privateKey,
              { algorithm: 'RS256', expiresIn: '15m' },
            );
            const refreshToken = uuidv4();
            await redis.setex(`session:${refreshToken}`, 7 * 24 * 60 * 60, userId);
            await redis.sadd(`user:sessions:${userId}`, refreshToken);
            return { accessToken, refreshToken };
          });

          done(null, { user, tokenPair } as unknown as Express.User);
        } catch (err) {
          done(err as Error);
        }
      },
    ),
  );
}
