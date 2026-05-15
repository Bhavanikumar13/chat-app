import http from 'http';
import jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';

import { createRedisClient } from '../config/redis';
import { PresenceService } from '../services/presence/presence.service';
import { registerChatHandlers } from './chat.handler';
import { registerTypingHandlers } from './typing.handler';
import { registerOfflineHandlers } from './offline.handler';
import { registerCallHandlers } from './call.handler';

let io: Server;

export function getIO(): Server {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
}

function jwtMiddleware(socket: Socket, next: (err?: Error) => void): void {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) {
    return next(new Error('Authentication required'));
  }

  try {
    const publicKey = Buffer.from(process.env.JWT_PUBLIC_KEY || '', 'base64').toString();
    const decoded = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload;
    (socket as Socket & { userId: string; userRole: string }).userId = decoded.id as string;
    (socket as Socket & { userId: string; userRole: string }).userRole = decoded.role as string;
    next();
  } catch {
    next(new Error('Invalid or expired token'));
  }
}

export function initializeSocket(server: http.Server): Server {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Redis adapter for horizontal scaling
  const pubClient = createRedisClient();
  const subClient = createRedisClient();
  io.adapter(createAdapter(pubClient, subClient));

  // Define namespaces
  const chatNS = io.of('/chat');
  const presenceNS = io.of('/presence');
  const callNS = io.of('/call');
  const notificationNS = io.of('/notification');

  // Apply JWT middleware to all namespaces
  chatNS.use(jwtMiddleware);
  presenceNS.use(jwtMiddleware);
  callNS.use(jwtMiddleware);
  notificationNS.use(jwtMiddleware);

  // Chat namespace
  chatNS.on('connection', async (socket) => {
    const userId = (socket as Socket & { userId: string }).userId;

    // Join personal room
    await socket.join(userId);

    // Register handlers
    registerChatHandlers(chatNS, socket, userId);
    registerTypingHandlers(chatNS, socket, userId);
    registerOfflineHandlers(chatNS, socket, userId);

    // Mark online
    await PresenceService.markOnline(userId);

    socket.on('disconnect', async () => {
      await PresenceService.markOffline(userId);
    });
  });

  // Presence namespace
  presenceNS.on('connection', async (socket) => {
    const userId = (socket as Socket & { userId: string }).userId;
    await socket.join(userId);
    await PresenceService.markOnline(userId);

    socket.on('disconnect', async () => {
      await PresenceService.markOffline(userId);
    });
  });

  // Call namespace
  callNS.on('connection', (socket) => {
    const userId = (socket as Socket & { userId: string }).userId;
    socket.join(userId);
    registerCallHandlers(callNS, socket, userId);
  });

  // Notification namespace
  notificationNS.on('connection', (socket) => {
    const userId = (socket as Socket & { userId: string }).userId;
    socket.join(userId);
  });

  return io;
}
