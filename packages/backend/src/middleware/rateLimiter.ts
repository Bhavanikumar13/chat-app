import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';

import { redis } from '../config/redis';

// Helper: ioredis sendCommand adapter for rate-limit-redis
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sendCommand = (...args: string[]): any => redis.call(args[0], ...args.slice(1));

// ── Authenticated limiter: 100 req/min per userId ─────────────────────────────
export const authenticatedLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => (req.user as { id?: string } | undefined)?.id || req.ip || 'unknown',
  store: new RedisStore({
    sendCommand,
    prefix: 'rl:auth:',
  }),
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: 60,
      },
    });
  },
});

// ── Unauthenticated limiter: 20 req/min per IP ────────────────────────────────
export const unauthenticatedLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => req.ip || 'unknown',
  store: new RedisStore({
    sendCommand,
    prefix: 'rl:unauth:',
  }),
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: 60,
      },
    });
  },
});

// ── Message limiter: 50 messages/min per user → 5-min suspension ──────────────
export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => (req.user as { id?: string } | undefined)?.id || req.ip || 'unknown',
  store: new RedisStore({
    sendCommand,
    prefix: 'rl:msg:',
  }),
  handler: async (req: Request, res: Response, _next: NextFunction) => {
    const userId = (req.user as { id?: string } | undefined)?.id;
    if (userId) {
      await redis.setex(`suspended:${userId}`, 5 * 60, '1');
      console.log(`[RateLimit] User ${userId} suspended for 5 minutes due to message spam`);
    }
    res.status(429).json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: 300,
      },
    });
  },
});
