import { Document, Model, Schema, Types, model } from 'mongoose';

// Call interface

export interface ICall extends Document {
  callerId: Types.ObjectId;
  calleeId: Types.ObjectId;
  type: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'declined' | 'missed';
  startedAt?: Date;
  endedAt?: Date;
  durationSeconds?: number;
  mediaTypes?: ('audio' | 'video')[];
  usedTurnRelay: boolean;
  createdAt: Date;
}

// Call schema

const CallSchema = new Schema<ICall>(
  {
    callerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    calleeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['audio', 'video'], required: true },
    status: {
      type: String,
      enum: ['ringing', 'active', 'ended', 'declined', 'missed'],
      required: true,
      default: 'ringing',
    },
    startedAt: { type: Date },
    endedAt: { type: Date },
    durationSeconds: { type: Number },
    mediaTypes: { type: [String], enum: ['audio', 'video'] },
    usedTurnRelay: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

// Indexes

CallSchema.index({ callerId: 1 });
CallSchema.index({ calleeId: 1 });

// Model export

export const Call: Model<ICall> = model<ICall>('Call', CallSchema);
