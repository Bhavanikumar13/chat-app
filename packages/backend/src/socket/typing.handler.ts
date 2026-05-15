import { Namespace, Socket } from 'socket.io';

import { redis } from '../config/redis';

const TYPING_TTL_SECONDS = 3;

export function registerTypingHandlers(namespace: Namespace, socket: Socket, userId: string): void {
  // typing:start
  socket.on('typing:start', async (data: { conversationId: string }) => {
    try {
      const key = `typing:${data.conversationId}:${userId}`;
      await redis.setex(key, TYPING_TTL_SECONDS, '1');

      // Emit to room excluding sender
      socket.to(data.conversationId).emit('typing:start', {
        conversationId: data.conversationId,
        userId,
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // typing:stop
  socket.on('typing:stop', async (data: { conversationId: string }) => {
    try {
      const key = `typing:${data.conversationId}:${userId}`;
      await redis.del(key);

      // Emit to room excluding sender
      socket.to(data.conversationId).emit('typing:stop', {
        conversationId: data.conversationId,
        userId,
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });
}
