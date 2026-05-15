import { z } from 'zod';

import { User } from '../../models/User';
import { AppError } from '../../types/errors';

const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).optional(),
  bio: z.string().max(500).optional(),
  statusText: z.string().max(200).optional(),
  profilePictureUrl: z.string().url().optional(),
});

const UpdateSettingsSchema = z.object({
  privacySettings: z.object({
    showLastSeen: z.boolean().optional(),
    showProfilePicture: z.enum(['everyone', 'contacts', 'nobody']).optional(),
    showStatus: z.boolean().optional(),
    allowGroupInvites: z.enum(['everyone', 'contacts']).optional(),
  }).optional(),
  notificationSettings: z.object({
    soundEnabled: z.boolean().optional(),
    mutedConversations: z.array(z.string()).optional(),
  }).optional(),
});

export const UserService = {
  async updateProfile(userId: string, data: unknown) {
    const parsed = UpdateProfileSchema.safeParse(data);
    if (!parsed.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        fields[key] = [...(fields[key] || []), issue.message];
      }
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', fields);
    }

    const user = await User.findByIdAndUpdate(userId, parsed.data, { new: true });
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return user;
  },

  async updateSettings(userId: string, settings: unknown) {
    const parsed = UpdateSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR');
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.privacySettings) {
      for (const [k, v] of Object.entries(parsed.data.privacySettings)) {
        if (v !== undefined) update[`privacySettings.${k}`] = v;
      }
    }
    if (parsed.data.notificationSettings) {
      for (const [k, v] of Object.entries(parsed.data.notificationSettings)) {
        if (v !== undefined) update[`notificationSettings.${k}`] = v;
      }
    }

    const user = await User.findByIdAndUpdate(userId, { $set: update }, { new: true });
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return user;
  },

  async pinConversation(userId: string, conversationId: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (user.pinnedConversations.includes(conversationId)) {
      return user;
    }

    if (user.pinnedConversations.length >= 3) {
      throw new AppError('Cannot pin more than 3 conversations', 400, 'PIN_LIMIT_EXCEEDED');
    }

    user.pinnedConversations.push(conversationId);
    await user.save();
    return user;
  },

  async archiveConversation(userId: string, conversationId: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (!user.notificationSettings.mutedConversations.includes(conversationId)) {
      user.notificationSettings.mutedConversations.push(conversationId);
      await user.save();
    }
    return user;
  },

  async searchUsers(query: string, requestingUserId: string) {
    if (query.length < 2) {
      throw new AppError('Search query must be at least 2 characters', 400, 'QUERY_TOO_SHORT');
    }

    const users = await User.find(
      { $text: { $search: query }, _id: { $ne: requestingUserId } },
      { score: { $meta: 'textScore' } },
    )
      .sort({ score: { $meta: 'textScore' } })
      .limit(20)
      .lean();

    return users.map((u) => {
      const result = { ...u } as Record<string, unknown>;
      if (u.privacySettings?.showLastSeen === false) {
        delete result.phoneNumber;
      }
      return result;
    });
  },

  async getUserById(userId: string, requestingUserId: string) {
    const user = await User.findById(userId).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const result = { ...user } as Record<string, unknown>;

    // Apply privacy settings
    if (user.privacySettings?.showLastSeen === false) {
      delete result.phoneNumber;
    }

    // Remove sensitive fields
    delete result.passwordHash;
    delete result.devices;
    delete result.loginAttempts;
    delete result.lockedUntil;

    return result;
  },

  async addDevice(userId: string, fcmToken: string, platform: 'web' | 'android' | 'ios') {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const exists = user.devices.some((d) => d.fcmToken === fcmToken);
    if (!exists) {
      user.devices.push({ fcmToken, platform, registeredAt: new Date() });
      await user.save();
    }
    return user;
  },

  async removeDevice(userId: string, fcmToken: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    user.devices = user.devices.filter((d) => d.fcmToken !== fcmToken);
    await user.save();
    return user;
  },
};
