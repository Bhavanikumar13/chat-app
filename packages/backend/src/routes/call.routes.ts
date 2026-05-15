import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter } from '../middleware/rateLimiter';
import { Call } from '../models/Call';

const router = Router();

router.use(authenticate);
router.use(authenticatedLimiter);

// GET /api/calls/turn-credentials
router.get('/turn-credentials', (req: Request, res: Response) => {
  const turnSecret = process.env.TURN_SECRET || 'default-turn-secret';
  const ttl = 24 * 60 * 60; // 24 hours
  const timestamp = Math.floor(Date.now() / 1000) + ttl;
  const username = `${timestamp}:${req.user!.id}`;

  const credential = crypto
    .createHmac('sha1', turnSecret)
    .update(username)
    .digest('base64');

  res.json({
    username,
    credential,
    ttl,
    uris: [
      `stun:${process.env.TURN_HOST || 'stun.example.com'}:3478`,
      `turn:${process.env.TURN_HOST || 'turn.example.com'}:3478`,
    ],
  });
});

// GET /api/calls/history
router.get('/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { Types } = await import('mongoose');
    const userId = new Types.ObjectId(req.user!.id);

    const calls = await Call.find({
      $or: [{ callerId: userId }, { calleeId: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json(calls);
  } catch (err) {
    next(err);
  }
});

export default router;
