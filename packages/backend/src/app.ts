import compression from 'compression';
import cors from 'cors';
import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import http from 'http';
import morgan from 'morgan';
import passport from 'passport';

import { redis } from './config/redis';
import { configurePassport } from './config/passport';
import { errorHandler } from './middleware/errorHandler';
import { httpsRedirect } from './middleware/httpsRedirect';
import { sanitize } from './middleware/sanitize';
import { unauthenticatedLimiter } from './middleware/rateLimiter';

import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import messageRoutes from './routes/message.routes';
import groupRoutes from './routes/group.routes';
import mediaRoutes from './routes/media.routes';
import callRoutes from './routes/call.routes';
import storyRoutes from './routes/story.routes';
import adminRoutes from './routes/admin.routes';

const app = express();

// ── HTTPS redirect + HSTS ─────────────────────────────────────────────────────
app.use(httpsRedirect);

// ── Security headers ──────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigin = process.env.FRONTEND_URL ?? 'http://localhost:5173';
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  }),
);

// ── Compression ───────────────────────────────────────────────────────────────
app.use(compression());

// ── Request logging ───────────────────────────────────────────────────────────
const morganFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
app.use(morgan(morganFormat));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Input sanitization ────────────────────────────────────────────────────────
app.use(sanitize);

// ── Passport ──────────────────────────────────────────────────────────────────
configurePassport();
app.use(passport.initialize());

// ── 503 capacity check ────────────────────────────────────────────────────────
app.use(async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const atCapacity = await redis.get('server:at_capacity');
    if (atCapacity) {
      res.setHeader('Retry-After', '60');
      res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Server is at capacity. Please retry later.' } });
      return;
    }
  } catch {
    // Redis unavailable — don't block requests
  }
  next();
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ── Unauthenticated rate limiter for public routes ────────────────────────────
app.use('/api/auth', unauthenticatedLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api', messageRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/admin', adminRoutes);

// ── Global error handler (must be last) ───────────────────────────────────────
app.use(errorHandler);

// ── HTTP server ───────────────────────────────────────────────────────────────
export const server = http.createServer(app);

export default app;
