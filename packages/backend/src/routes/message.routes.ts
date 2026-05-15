import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter, messageLimiter } from '../middleware/rateLimiter';
import { MessageService } from '../services/message/message.service';
import { UserService } from '../services/user/user.service';

const router = Router();

router.use(authenticate);
router.use(authenticatedLimiter);

// GET /api/conversations
router.get('/conversations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversations = await MessageService.listConversations(req.user!.id);
    res.json(conversations);
  } catch (err) {
    next(err);
  }
});

// GET /api/conversations/:id/messages
router.get('/conversations/:id/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cursor, limit } = req.query as { cursor?: string; limit?: string };
    const messages = await MessageService.getConversationHistory(
      req.params.id,
      cursor,
      limit ? parseInt(limit, 10) : undefined,
    );
    res.json(messages);
  } catch (err) {
    next(err);
  }
});

// POST /api/conversations/:id/messages (REST fallback)
router.post('/conversations/:id/messages', messageLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const message = await MessageService.sendMessage({
      ...req.body,
      conversationId: req.params.id,
      senderId: req.user!.id,
    });
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/conversations/:id/pin
router.patch('/conversations/:id/pin', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.pinConversation(req.user!.id, req.params.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/conversations/:id/archive
router.patch('/conversations/:id/archive', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await UserService.archiveConversation(req.user!.id, req.params.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
});

// GET /api/messages/search?q=
router.get('/messages/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = (req.query.q as string) || '';
    const messages = await MessageService.searchMessages(req.user!.id, query);
    res.json(messages);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/messages/:id
router.delete('/messages/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { scope } = req.body as { scope?: 'all' | 'self' };
    const message = await MessageService.deleteMessage(req.params.id, req.user!.id, scope || 'self');
    res.json(message);
  } catch (err) {
    next(err);
  }
});

// POST /api/messages/:id/reactions
router.post('/messages/:id/reactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { emoji } = req.body as { emoji: string };
    const message = await MessageService.addReaction(req.params.id, req.user!.id, emoji);
    res.json(message);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/messages/:id/reactions
router.delete('/messages/:id/reactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const message = await MessageService.removeReaction(req.params.id, req.user!.id);
    res.json(message);
  } catch (err) {
    next(err);
  }
});

export default router;
