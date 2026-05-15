import { Document, Model, Schema, Types, model } from 'mongoose';

// Sub-document interface

export interface IGroupMember {
  userId: Types.ObjectId;
  role: 'admin' | 'member';
  joinedAt: Date;
  addedBy: Types.ObjectId;
}

// Main Group interface

export interface IGroup extends Document {
  name: string;
  description?: string;
  pictureUrl?: string;
  createdBy: Types.ObjectId;
  members: IGroupMember[];
  maxMembers: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Sub-document schema

const GroupMemberSchema = new Schema<IGroupMember>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    role: { type: String, enum: ['admin', 'member'], required: true, default: 'member' },
    joinedAt: { type: Date, required: true, default: () => new Date() },
    addedBy: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  },
  { _id: false }
);

// Main Group schema

const GroupSchema = new Schema<IGroup>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    pictureUrl: { type: String },
    createdBy: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    members: { type: [GroupMemberSchema], required: true, default: [] },
    maxMembers: { type: Number, required: true, default: 1000 },
    isActive: { type: Boolean, required: true, default: true },
  },
  {
    timestamps: true,
  }
);

// Indexes

GroupSchema.index({ 'members.userId': 1 });
GroupSchema.index({ createdBy: 1 });
GroupSchema.index({ name: 'text' });

// Model export

export const Group: Model<IGroup> = model<IGroup>('Group', GroupSchema);
