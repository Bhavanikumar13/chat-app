import { Document, Model, Schema, Types, model } from 'mongoose';

// Sub-document interface

export interface IStoryView {
  userId: Types.ObjectId;
  viewedAt: Date;
}

// Main Story interface

export interface IStory extends Document {
  authorId: Types.ObjectId;
  type: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption?: string;
  backgroundColor?: string; // for text stories
  viewers: IStoryView[];
  isExpired: boolean;
  expiresAt: Date; // createdAt + 24h
  createdAt: Date;
  updatedAt: Date;
}

// Sub-document schema

const StoryViewSchema = new Schema<IStoryView>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    viewedAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false }
);

// Main Story schema

const StorySchema = new Schema<IStory>(
  {
    authorId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
    type: { type: String, enum: ['image', 'video', 'text'], required: true },
    mediaUrl: { type: String },
    caption: { type: String, trim: true },
    backgroundColor: { type: String }, // for text stories
    viewers: { type: [StoryViewSchema], required: true, default: [] },
    isExpired: { type: Boolean, required: true, default: false },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
    },
  },
  {
    timestamps: true,
  }
);

// Indexes

StorySchema.index({ authorId: 1 });
StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index for auto-expiry

// Model export

export const Story: Model<IStory> = model<IStory>('Story', StorySchema);
