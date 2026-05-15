import { Namespace, Socket } from 'socket.io';

import { MessageService } from '../services/message/message.service';

export function registerChatHandlers(namespace: Namespace, socket: Socket, userId: string): void {
  // message:send
  socket.on('message:send', async (data: {
    conversationId: string;
    content?: string;
    type: string;
    mediaUrl?: string;
    replyToId?: string;
    recipientId?: string;
    groupId?: string;
  }) => {
    try {
      const message = await MessageService.sendMessage({
        conversationId: data.conversationId,
        senderId: userId,
        recipientId: data.recipientId,
        groupId: data.groupId,
        type: data.type,
        content: data.content,
        mediaUrl: data.mediaUrl,
        replyToMessageId: data.replyToId,
        isEncrypted: false,
      });

      // Emit to recipient room
      if (data.recipientId) {
        namespace.to(data.recipientId).emit('message:new', message);
      } else if (data.groupId) {
        namespace.to(data.conversationId).emit('message:new', message);
      }

      // Emit to sender's other devices
      namespace.to(userId).except(socket.id).emit('sync:message', message);
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // message:delivered
  socket.on('message:delivered', async (data: { messageId: string }) => {
    try {
      const message = await MessageService.acknowledgeDelivery(data.messageId, userId);
      const senderId = message.senderId.toString();
      namespace.to(senderId).emit('message:delivered', {
        messageId: data.messageId,
        deliveredAt: new Date(),
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // message:read
  socket.on('message:read', async (data: { messageId: string; conversationId: string }) => {
    try {
      const message = await MessageService.markRead(data.messageId, userId);
      const senderId = message.senderId.toString();

      namespace.to(senderId).emit('message:read', {
        messageId: data.messageId,
        readAt: new Date(),
      });

      // Sync read status to sender's other devices
      namespace.to(userId).except(socket.id).emit('sync:read-status', {
        messageId: data.messageId,
        status: 'read',
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // message:delete
  socket.on('message:delete', async (data: { messageId: string; scope: 'all' | 'self' }) => {
    try {
      const message = await MessageService.deleteMessage(data.messageId, userId, data.scope || 'self');
      namespace.to(message.conversationId).emit('message:deleted', {
        messageId: data.messageId,
        scope: data.scope,
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // message:reaction
  socket.on('message:reaction', async (data: { messageId: string; emoji: string; action: 'add' | 'remove' }) => {
    try {
      let message;
      if (data.action === 'remove') {
        message = await MessageService.removeReaction(data.messageId, userId);
      } else {
        message = await MessageService.addReaction(data.messageId, userId, data.emoji);
      }

      namespace.to(message.conversationId).emit('message:reaction', {
        messageId: data.messageId,
        reactions: message.reactions,
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });
}
