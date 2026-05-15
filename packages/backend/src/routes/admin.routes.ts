import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { AdminService } from '../services/admin/admin.service';

const router = Router();

router.use(authenticate);
router.use(requireAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const metrics = await AdminService.getDashboardMetrics();
    res.json(metrics);
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users/search?q=
router.get('/users/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = (req.query.q as string) || '';
    const users = await AdminService.searchUsers(query);
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/suspend
router.post('/users/:id/suspend', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { reason } = req.body as { reason: string };
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    await AdminService.suspendUser(req.user!.id, req.params.id, reason, ipAddress);
    res.json({ message: 'User suspended' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id/suspend
router.delete('/users/:id/suspend', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    await AdminService.unsuspendUser(req.user!.id, req.params.id, ipAddress);
    res.json({ message: 'User unsuspended' });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/messages/:id/flag
router.post('/messages/:id/flag', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { reason } = req.body as { reason: string };
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    await AdminService.flagMessage(req.user!.id, req.params.id, reason, ipAddress);
    res.json({ message: 'Message flagged' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/messages/:id
router.delete('/messages/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
    await AdminService.removeMessage(req.user!.id, req.params.id, ipAddress);
    res.json({ message: 'Message removed' });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { adminId, action, targetType, page, limit } = req.query as Record<string, string>;
    const result = await AdminService.getAuditLogs({
      adminId,
      action,
      targetType,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
