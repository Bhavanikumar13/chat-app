import { Types } from 'mongoose';
import { z } from 'zod';

import { Message } from '../../models/Message';
import { AppError } from '../../types/errors';

const SendMessageSchema = z.object({
  conversationId: z.string().min(1),
  senderId: z.string().min(1),
  recipientId: z.string().optional(),
  groupId: z.string().optional(),
  type: z.enum(['text', 'image', 'video', 'audio', 'document', 'gif', 'voice', 'system']),
  content: z.string().max(4096).optional(),
  isEncrypted: z.boolean().default(false),
  mediaUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  mediaMetadata: z.object({
    fileName: z.string(),
    mimeType: z.string(),
    size: z.number(),
    url: z.string(),
    thumbnailUrl: z.string().optional(),
    duration: z.number().optional(),
  }).optional(),
  replyToMessageId: z.string().optional(),
});

const DELETE_WINDOW_MS = 60 * 60 * 1000; // 60 minutes

export const MessageService = {
  async sendMessage(payload: unknown) {
    const parsed = SendMessageSchema.safeParse(payload);
    if (!parsed.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        fields[key] = [...(fields[key] || []), issue.message];
      }
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', fields);
    }

    const data = parsed.data;
    const message = await Message.create({
      ...data,
      senderId: new Types.ObjectId(data.senderId),
      recipientId: data.recipientId ? new Types.ObjectId(data.recipientId) : undefined,
      groupId: data.groupId ? new Types.ObjectId(data.groupId) : undefined,
      replyToMessageId: data.replyToMessageId ? new Types.ObjectId(data.replyToMessageId) : undefined,
      deliveryStatus: 'sent',
    });

    return message;
  },

  async acknowledgeDelivery(messageId: string, _userId: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    if (message.deliveryStatus === 'sent') {
      message.deliveryStatus = 'delivered';
      await message.save();
    }
    return message;
  },

  async markRead(messageId: string, _userId: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    // Enforce monotonicity: only upgrade status
    if (message.deliveryStatus === 'sent' || message.deliveryStatus === 'delivered') {
      message.deliveryStatus = 'read';
      await message.save();
    }
    return message;
  },

  async deleteMessage(messageId: string, userId: string, scope: 'all' | 'self') {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    const senderId = message.senderId.toString();
    const withinWindow = Date.now() - message.createdAt.getTime() < DELETE_WINDOW_MS;

    if (scope === 'all' && senderId === userId && withinWindow) {
      message.isDeletedForAll = true;
    } else {
      const userObjId = new Types.ObjectId(userId);
      if (!message.deletedForUsers.some((id) => id.equals(userObjId))) {
        message.deletedForUsers.push(userObjId);
      }
    }

    await message.save();
    return message;
  },

  async addReaction(messageId: string, userId: string, emoji: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    const userObjId = new Types.ObjectId(userId);
    const existingIdx = message.reactions.findIndex((r) => r.userId.equals(userObjId));

    if (existingIdx >= 0) {
      message.reactions[existingIdx].emoji = emoji;
      message.reactions[existingIdx].createdAt = new Date();
    } else {
      message.reactions.push({ userId: userObjId, emoji, createdAt: new Date() });
    }

    await message.save();
    return message;
  },

  async removeReaction(messageId: string, userId: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    const userObjId = new Types.ObjectId(userId);
    message.reactions = message.reactions.filter((r) => !r.userId.equals(userObjId));
    await message.save();
    return message;
  },

  async searchMessages(userId: string, query: string) {
    if (query.length < 2) {
      throw new AppError('Search query must be at least 2 characters', 400, 'QUERY_TOO_SHORT');
    }

    const userObjId = new Types.ObjectId(userId);
    const messages = await Message.find({
      $text: { $search: query },
      $or: [
        { senderId: userObjId },
        { recipientId: userObjId },
      ],
      isDeletedForAll: false,
      deletedForUsers: { $ne: userObjId },
    })
      .sort({ score: { $meta: 'textScore' } })
      .limit(50)
      .lean();

    return messages;
  },

  async getConversationHistory(conversationId: string, cursor?: string, limit = 50) {
    const query: Record<string, unknown> = { conversationId };
    if (cursor) {
      query.createdAt = { $lt: new Date(cursor) };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return messages;
  },

  async listConversations(userId: string) {
    const userObjId = new Types.ObjectId(userId);

    // Get distinct conversationIds for this user
    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [{ senderId: userObjId }, { recipientId: userObjId }],
          isDeletedForAll: false,
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $group: {
          _id: '$conversationId',
          lastMessage: { $first: '$$ROOT' },
        },
      },
      {
        $sort: { 'lastMessage.createdAt': -1 },
      },
    ]);

    return conversations;
  },
};
