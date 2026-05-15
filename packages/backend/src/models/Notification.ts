import { Document, Model, Schema, Types, model } from 'mongoose';

// Notification interface

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: 'message' | 'mention' | 'call' | 'group_invite' | 'system';
  title: string;
  body: string;
  data: Record<string, unknown>;
  isRead: boolean;
  deliveredAt?: Date;
  createdAt: Date;
}

// Notification schema

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['message', 'mention', 'call', 'group_invite', 'system'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    data: { type: Schema.Types.Mixed, required: true, default: {} },
    isRead: { type: Boolean, required: true, default: false },
    deliveredAt: { type: Date },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

// Indexes

NotificationSchema.index({ userId: 1 });

// Model export

export const Notification: Model<INotification> = model<INotification>(
  'Notification',
  NotificationSchema,
);
