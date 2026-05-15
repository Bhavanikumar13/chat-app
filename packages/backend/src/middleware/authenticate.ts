import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

import { redis } from '../config/redis';

export interface AuthUser {
  id: string;
  role: string;
  jti: string;
}

// Extend Express Request type — override passport's User with our AuthUser
declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface User extends AuthUser {}
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing or invalid authorization header' } });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const publicKey = Buffer.from(process.env.JWT_PUBLIC_KEY || '', 'base64').toString();
    const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload;

    if (!decoded.jti) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
      return;
    }

    // Check blocklist
    const blocked = await redis.get(`blocklist:${decoded.jti}`);
    if (blocked) {
      res.status(401).json({ error: { code: 'TOKEN_REVOKED', message: 'Token has been revoked' } });
      return;
    }

    req.user = {
      id: decoded.id as string,
      role: decoded.role as string,
      jti: decoded.jti,
    };

    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: { code: 'TOKEN_EXPIRED', message: 'Token has expired' } });
    } else {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
    }
  }
}
