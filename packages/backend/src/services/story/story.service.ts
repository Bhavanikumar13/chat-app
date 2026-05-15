import { Types } from 'mongoose';
import { z } from 'zod';

import { Story } from '../../models/Story';
import { AppError } from '../../types/errors';

const CreateStorySchema = z.object({
  type: z.enum(['image', 'video', 'text']),
  mediaUrl: z.string().url().optional(),
  caption: z.string().max(500).optional(),
  backgroundColor: z.string().optional(),
});

export const StoryService = {
  async createStory(authorId: string, data: unknown) {
    const parsed = CreateStorySchema.safeParse(data);
    if (!parsed.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        fields[key] = [...(fields[key] || []), issue.message];
      }
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', fields);
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const story = await Story.create({
      authorId: new Types.ObjectId(authorId),
      ...parsed.data,
      expiresAt,
    });

    return story;
  },

  async getStoriesForUser(userId: string) {
    // Return stories from all users that haven't expired
    // In a full implementation, this would filter to contacts only
    const stories = await Story.find({
      expiresAt: { $gt: new Date() },
      isExpired: false,
    })
      .sort({ createdAt: -1 })
      .lean();

    return stories;
  },

  async recordView(storyId: string, viewerId: string) {
    const story = await Story.findById(storyId);
    if (!story) throw new AppError('Story not found', 404, 'STORY_NOT_FOUND');

    const viewerObjId = new Types.ObjectId(viewerId);
    const alreadyViewed = story.viewers.some((v) => v.userId.equals(viewerObjId));

    if (!alreadyViewed) {
      story.viewers.push({ userId: viewerObjId, viewedAt: new Date() });
      await story.save();
    }

    return story;
  },

  async deleteStory(storyId: string, userId: string) {
    const story = await Story.findById(storyId);
    if (!story) throw new AppError('Story not found', 404, 'STORY_NOT_FOUND');

    if (story.authorId.toString() !== userId) {
      throw new AppError('Not authorized to delete this story', 403, 'FORBIDDEN');
    }

    await Story.findByIdAndDelete(storyId);
    return { deleted: true };
  },
};
