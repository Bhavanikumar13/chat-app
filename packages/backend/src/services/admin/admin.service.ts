import { Types } from 'mongoose';

import { redis } from '../../config/redis';
import { AuditLog } from '../../models/AuditLog';
import { Message } from '../../models/Message';
import { User } from '../../models/User';
import { AppError } from '../../types/errors';

export const AdminService = {
  async getDashboardMetrics() {
    // Count active users via Redis presence keys
    const presenceKeys = await redis.keys('presence:*');
    const onlineCount = presenceKeys.filter(async (k) => {
      const val = await redis.get(k);
      return val === 'online';
    }).length;

    // Count messages in last minute
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);
    const recentMessages = await Message.countDocuments({ createdAt: { $gte: oneMinuteAgo } });

    return {
      activeUsers: onlineCount,
      messagesLastMinute: recentMessages,
      timestamp: new Date(),
    };
  },

  async searchUsers(query: string) {
    if (!query || query.length < 1) {
      throw new AppError('Query is required', 400, 'VALIDATION_ERROR');
    }

    const users = await User.find({
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { phoneNumber: { $regex: query, $options: 'i' } },
      ],
    })
      .select('-passwordHash')
      .limit(50)
      .lean();

    return users;
  },

  async suspendUser(adminId: string, userId: string, reason: string, ipAddress: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    await User.findByIdAndUpdate(userId, {
      isSuspended: true,
      suspendedAt: new Date(),
      suspendedReason: reason,
    });

    // Delete all sessions from Redis
    const sessions = await redis.smembers(`user:sessions:${userId}`);
    for (const session of sessions) {
      await redis.del(`session:${session}`);
    }
    await redis.del(`user:sessions:${userId}`);

    await AuditLog.create({
      adminId: new Types.ObjectId(adminId),
      action: 'suspend_user',
      targetType: 'user',
      targetId: new Types.ObjectId(userId),
      details: { reason },
      ipAddress,
    });
  },

  async unsuspendUser(adminId: string, userId: string, ipAddress: string) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    await User.findByIdAndUpdate(userId, {
      isSuspended: false,
      $unset: { suspendedAt: 1, suspendedReason: 1 },
    });

    await AuditLog.create({
      adminId: new Types.ObjectId(adminId),
      action: 'unsuspend_user',
      targetType: 'user',
      targetId: new Types.ObjectId(userId),
      details: {},
      ipAddress,
    });
  },

  async flagMessage(adminId: string, messageId: string, reason: string, ipAddress: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    await AuditLog.create({
      adminId: new Types.ObjectId(adminId),
      action: 'flag_message',
      targetType: 'message',
      targetId: new Types.ObjectId(messageId),
      details: { reason },
      ipAddress,
    });
  },

  async removeMessage(adminId: string, messageId: string, ipAddress: string) {
    const message = await Message.findById(messageId);
    if (!message) throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');

    await Message.findByIdAndUpdate(messageId, { isDeletedForAll: true });

    await AuditLog.create({
      adminId: new Types.ObjectId(adminId),
      action: 'remove_message',
      targetType: 'message',
      targetId: new Types.ObjectId(messageId),
      details: {},
      ipAddress,
    });
  },

  async getAuditLogs(filters: {
    adminId?: string;
    action?: string;
    targetType?: string;
    page?: number;
    limit?: number;
  }) {
    const { adminId, action, targetType, page = 1, limit = 50 } = filters;
    const query: Record<string, unknown> = {};

    if (adminId) query.adminId = new Types.ObjectId(adminId);
    if (action) query.action = action;
    if (targetType) query.targetType = targetType;

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs,
      total,
      page,
      pages: Math.ceil(total / limit),
    };
  },
};
