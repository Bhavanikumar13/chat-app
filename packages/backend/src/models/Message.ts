import { Document, Model, Schema, Types, model } from 'mongoose';

// Sub-document interfaces

export interface IReaction {
  userId: Types.ObjectId;
  emoji: string;
  createdAt: Date;
}

export interface IMediaMetadata {
  fileName: string;
  mimeType: string;
  size: number; // bytes
  url: string;
  thumbnailUrl?: string;
  duration?: number; // seconds, for audio/video
}

// Main Message interface

export interface IMessage extends Document {
  conversationId: string; // userId:userId (sorted) or groupId
  senderId: Types.ObjectId;
  recipientId?: Types.ObjectId; // null for group messages
  groupId?: Types.ObjectId; // null for direct messages
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'gif' | 'voice' | 'system';
  content?: string; // plaintext or ciphertext (E2EE)
  isEncrypted: boolean;
  mediaUrl?: string;
  thumbnailUrl?: string;
  mediaMetadata?: IMediaMetadata;
  deliveryStatus: 'sent' | 'delivered' | 'read';
  reactions: IReaction[];
  isDeletedForAll: boolean;
  deletedForUsers: Types.ObjectId[]; // users who deleted for themselves
  replyToMessageId?: Types.ObjectId;
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Sub-document schemas

const ReactionSchema = new Schema<IReaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    emoji: { type: String, required: true },
    createdAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false }
);

const MediaMetadataSchema = new Schema<IMediaMetadata>(
  {
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    thumbnailUrl: { type: String },
    duration: { type: Number },
  },
  { _id: false }
);

// Main Message schema

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: String, required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recipientId: { type: Schema.Types.ObjectId, ref: 'User' },
    groupId: { type: Schema.Types.ObjectId, ref: 'Group' },
    type: {
      type: String,
      enum: ['text', 'image', 'video', 'audio', 'document', 'gif', 'voice', 'system'],
      required: true,
    },
    content: { type: String },
    isEncrypted: { type: Boolean, required: true, default: false },
    mediaUrl: { type: String },
    thumbnailUrl: { type: String },
    mediaMetadata: { type: MediaMetadataSchema },
    deliveryStatus: {
      type: String,
      enum: ['sent', 'delivered', 'read'],
      required: true,
      default: 'sent',
    },
    reactions: { type: [ReactionSchema], required: true, default: [] },
    isDeletedForAll: { type: Boolean, required: true, default: false },
    deletedForUsers: { type: [Schema.Types.ObjectId], ref: 'User', required: true, default: [] },
    replyToMessageId: { type: Schema.Types.ObjectId, ref: 'Message' },
    editedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Indexes

// Compound index for fetching conversation history sorted by time (most common query)
MessageSchema.index({ conversationId: 1, createdAt: -1 });

// Index for querying messages by sender
MessageSchema.index({ senderId: 1 });

// Text index on content for full-text search (requirement 13.1)
MessageSchema.index({ content: 'text' });

// Model export

export const Message: Model<IMessage> = model<IMessage>('Message', MessageSchema);
