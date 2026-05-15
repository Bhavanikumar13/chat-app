import { Document, Model, Schema, Types, model } from 'mongoose';

// AuditLog interface

export interface IAuditLog extends Document {
  adminId: Types.ObjectId;
  action: string; // 'suspend_user' | 'remove_message' | 'flag_message' | etc.
  targetType: 'user' | 'message' | 'group';
  targetId: Types.ObjectId;
  details: Record<string, unknown>;
  ipAddress: string;
  createdAt: Date;
}

// 90-day TTL in seconds
const NINETY_DAYS_IN_SECONDS = 90 * 24 * 60 * 60;

// AuditLog schema

const AuditLogSchema = new Schema<IAuditLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, trim: true },
    targetType: {
      type: String,
      enum: ['user', 'message', 'group'],
      required: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true },
    details: { type: Schema.Types.Mixed, required: true, default: {} },
    ipAddress: { type: String, required: true, trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

// TTL index on createdAt — documents expire after 90 days
AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: NINETY_DAYS_IN_SECONDS });

// Model export

export const AuditLog: Model<IAuditLog> = model<IAuditLog>('AuditLog', AuditLogSchema);
