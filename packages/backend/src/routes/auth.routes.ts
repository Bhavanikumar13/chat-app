import { Router, Request, Response, NextFunction } from 'express';
import passport from 'passport';

import { authenticate } from '../middleware/authenticate';
import { AuthService } from '../services/auth/auth.service';

const router = Router();

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await AuthService.register(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, otp } = req.body as { userId: string; otp: string };
    await AuthService.verifyOTP(userId, otp);
    res.json({ message: 'Account verified successfully' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tokens = await AuthService.login(req.body);
    res.json(tokens);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body as { refreshToken: string };
    const tokens = await AuthService.refreshToken(refreshToken);
    res.json(tokens);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout (authenticated)
router.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body as { refreshToken: string };
    const authHeader = req.headers.authorization!;
    const accessToken = authHeader.slice(7);
    await AuthService.logout(req.user!.id, accessToken, refreshToken);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { contact } = req.body as { contact: string };
    await AuthService.requestPasswordReset(contact);
    res.json({ message: 'If an account exists, a reset code has been sent' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, otp, newPassword } = req.body as { userId: string; otp: string; newPassword: string };
    await AuthService.resetPassword(userId, otp, newPassword);
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/oauth/google
router.get('/oauth/google', passport.authenticate('google', { scope: ['profile', 'email'], session: false }));

// GET /api/auth/oauth/google/callback
router.get(
  '/oauth/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  (req: Request, res: Response) => {
    const user = req.user as unknown as { tokenPair: { accessToken: string; refreshToken: string } };
    res.json(user.tokenPair);
  },
);

export default router;
