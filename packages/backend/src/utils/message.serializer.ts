import { z } from 'zod';

import { AppError } from '../types/errors';

// Zod schema for Message validation
const ReactionSchema = z.object({
  userId: z.union([z.string(), z.object({ toString: z.function() })]),
  emoji: z.string(),
  createdAt: z.union([z.date(), z.string()]).transform((v) => (typeof v === 'string' ? new Date(v) : v)),
});

const MediaMetadataSchema = z.object({
  fileName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  url: z.string(),
  thumbnailUrl: z.string().optional(),
  duration: z.number().optional(),
});

export const MessageSchema = z.object({
  _id: z.union([z.string(), z.object({ toString: z.function() })]).optional(),
  conversationId: z.string(),
  senderId: z.union([z.string(), z.object({ toString: z.function() })]),
  recipientId: z.union([z.string(), z.object({ toString: z.function() })]).optional(),
  groupId: z.union([z.string(), z.object({ toString: z.function() })]).optional(),
  type: z.enum(['text', 'image', 'video', 'audio', 'document', 'gif', 'voice', 'system']),
  content: z.string().optional(),
  isEncrypted: z.boolean(),
  mediaUrl: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  mediaMetadata: MediaMetadataSchema.optional(),
  deliveryStatus: z.enum(['sent', 'delivered', 'read']),
  reactions: z.array(ReactionSchema).default([]),
  isDeletedForAll: z.boolean(),
  deletedForUsers: z.array(z.union([z.string(), z.object({ toString: z.function() })])).default([]),
  replyToMessageId: z.union([z.string(), z.object({ toString: z.function() })]).optional(),
  editedAt: z.union([z.date(), z.string()]).transform((v) => (typeof v === 'string' ? new Date(v) : v)).optional(),
  createdAt: z.union([z.date(), z.string()]).transform((v) => (typeof v === 'string' ? new Date(v) : v)),
  updatedAt: z.union([z.date(), z.string()]).transform((v) => (typeof v === 'string' ? new Date(v) : v)).optional(),
});

export type MessageDTO = z.infer<typeof MessageSchema>;

export function serializeMessage(msg: unknown): string {
  return JSON.stringify(msg, (_key, value) => {
    if (value instanceof Date) {
      return value.toISOString();
    }
    return value;
  });
}

export function deserializeMessage(json: string): MessageDTO {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new AppError('Invalid JSON', 400, 'DESERIALIZATION_ERROR');
  }

  const result = MessageSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError('Invalid message format', 400, 'DESERIALIZATION_ERROR');
  }

  return result.data;
}
