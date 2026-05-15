import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter } from '../middleware/rateLimiter';
import { GroupService } from '../services/group/group.service';

const router = Router();

router.use(authenticate);
router.use(authenticatedLimiter);

// POST /api/groups
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = await GroupService.createGroup(req.user!.id, req.body);
    res.status(201).json(group);
  } catch (err) {
    next(err);
  }
});

// GET /api/groups/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = await GroupService.getGroup(req.params.id);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/groups/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = await GroupService.updateGroup(req.user!.id, req.params.id, req.body);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

// POST /api/groups/:id/members
router.post('/:id/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = req.body as { userId: string };
    const group = await GroupService.addMember(req.user!.id, req.params.id, userId);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/groups/:id/members/:userId
router.delete('/:id/members/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = await GroupService.removeMember(req.user!.id, req.params.id, req.params.userId);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/groups/:id/leave
router.delete('/:id/leave', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const group = await GroupService.leaveGroup(req.user!.id, req.params.id);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

export default router;
