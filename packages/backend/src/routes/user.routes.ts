import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter } from '../middleware/rateLimiter';
import { UserService } from '../services/user/user.service';

const router = Router();

// All user routes require authentication
router.use(authenticate);
router.use(authenticatedLimiter);

// GET /api/users/me
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.getUserById(req.user!.id, req.user!.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/me
router.patch('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.updateProfile(req.user!.id, req.body);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/me/settings
router.patch('/me/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.updateSettings(req.user!.id, req.body);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/search?q=
router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = (req.query.q as string) || '';
    const users = await UserService.searchUsers(query, req.user!.id);
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// POST /api/users/me/devices
router.post('/me/devices', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fcmToken, platform } = req.body as { fcmToken: string; platform: 'web' | 'android' | 'ios' };
    const user = await UserService.addDevice(req.user!.id, fcmToken, platform);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/me/devices/:token
router.delete('/me/devices/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.removeDevice(req.user!.id, req.params.token);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:userId  (must be after /me routes)
router.get('/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.getUserById(req.params.userId, req.user!.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

export default router;
