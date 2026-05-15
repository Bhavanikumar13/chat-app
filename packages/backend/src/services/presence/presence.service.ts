import { redis } from '../../config/redis';
import { User } from '../../models/User';

const LAST_SEEN_THROTTLE_SECONDS = 30;

export interface PresenceInfo {
  userId: string;
  isOnline: boolean;
  lastSeen: Date | null;
}

export const PresenceService = {
  async markOnline(userId: string): Promise<void> {
    await redis.set(`presence:${userId}`, 'online');

    // Broadcast to contacts via Socket.IO (imported lazily to avoid circular deps)
    try {
      const { getIO } = await import('../../socket/index');
      const io = getIO();
      io.of('/presence').to(userId).emit('presence:online', { userId });
    } catch {
      // Socket.IO may not be initialized yet
    }
  },

  async markOffline(userId: string): Promise<void> {
    await redis.set(`presence:${userId}`, 'offline');
    await PresenceService.updateLastSeen(userId);

    try {
      const user = await User.findById(userId).lean();
      const lastSeen = user?.updatedAt || new Date();

      const { getIO } = await import('../../socket/index');
      const io = getIO();
      io.of('/presence').to(userId).emit('presence:offline', { userId, lastSeen });
    } catch {
      // Socket.IO may not be initialized yet
    }
  },

  async getPresence(userId: string, requestingUserId: string): Promise<PresenceInfo> {
    const status = await redis.get(`presence:${userId}`);
    const isOnline = status === 'online';

    const user = await User.findById(userId).lean();
    if (!user) {
      return { userId, isOnline: false, lastSeen: null };
    }

    // Respect privacy settings
    if (!user.privacySettings?.showLastSeen && userId !== requestingUserId) {
      return { userId, isOnline, lastSeen: null };
    }

    return {
      userId,
      isOnline,
      lastSeen: user.updatedAt || null,
    };
  },

  async updateLastSeen(userId: string): Promise<void> {
    const throttleKey = `lastseen-update:${userId}`;
    const exists = await redis.get(throttleKey);
    if (exists) return;

    await redis.setex(throttleKey, LAST_SEEN_THROTTLE_SECONDS, '1');
    await User.findByIdAndUpdate(userId, { updatedAt: new Date() });
  },
};
