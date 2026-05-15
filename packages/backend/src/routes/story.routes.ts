import { Router, Request, Response, NextFunction } from 'express';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter } from '../middleware/rateLimiter';
import { StoryService } from '../services/story/story.service';
import { Story } from '../models/Story';
import { AppError } from '../types/errors';

const router = Router();

router.use(authenticate);
router.use(authenticatedLimiter);

// POST /api/stories
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const story = await StoryService.createStory(req.user!.id, req.body);
    res.status(201).json(story);
  } catch (err) {
    next(err);
  }
});

// GET /api/stories
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stories = await StoryService.getStoriesForUser(req.user!.id);
    res.json(stories);
  } catch (err) {
    next(err);
  }
});

// GET /api/stories/:id/viewers
router.get('/:id/viewers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const story = await Story.findById(req.params.id).lean();
    if (!story) throw new AppError('Story not found', 404, 'STORY_NOT_FOUND');
    res.json(story.viewers);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/stories/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await StoryService.deleteStory(req.params.id, req.user!.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/stories/:id/view
router.post('/:id/view', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const story = await StoryService.recordView(req.params.id, req.user!.id);
    res.json(story);
  } catch (err) {
    next(err);
  }
});

export default router;
