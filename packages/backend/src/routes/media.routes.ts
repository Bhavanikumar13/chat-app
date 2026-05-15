import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';

import { authenticate } from '../middleware/authenticate';
import { authenticatedLimiter } from '../middleware/rateLimiter';
import { MediaService } from '../services/media/media.service';

const router = Router();

// Multer: store in memory for processing
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB max (enforced per-type in service)
});

router.use(authenticate);
router.use(authenticatedLimiter);

// POST /api/media/upload
router.post('/upload', upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: { code: 'NO_FILE', message: 'No file provided' } });
      return;
    }
    const metadata = await MediaService.uploadMedia(req.file, req.user!.id);
    res.status(201).json(metadata);
  } catch (err) {
    next(err);
  }
});

// GET /api/media/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // In a full implementation this would query a MediaMetadata collection
    // For now return a stub response
    res.json({ id: req.params.id, message: 'Media metadata lookup not yet implemented' });
  } catch (err) {
    next(err);
  }
});

export default router;
