import { Types } from 'mongoose';
import { z } from 'zod';

import { Group } from '../../models/Group';
import { AppError } from '../../types/errors';

const CreateGroupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100),
  description: z.string().max(500).optional(),
  pictureUrl: z.string().url().optional(),
  memberIds: z.array(z.string()).min(1, 'At least one other member is required'),
});

const UpdateGroupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  pictureUrl: z.string().url().optional(),
});

const MAX_MEMBERS = 1000;

async function emitGroupEvent(event: string, payload: unknown): Promise<void> {
  try {
    const { getIO } = await import('../../socket/index');
    const io = getIO();
    io.of('/chat').emit(event, payload);
  } catch {
    // Socket.IO may not be initialized
  }
}

export const GroupService = {
  async createGroup(creatorId: string, data: unknown) {
    const parsed = CreateGroupSchema.safeParse(data);
    if (!parsed.success) {
      const fields: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'general';
        fields[key] = [...(fields[key] || []), issue.message];
      }
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', fields);
    }

    const { name, description, pictureUrl, memberIds } = parsed.data;
    const creatorObjId = new Types.ObjectId(creatorId);

    const members = [
      { userId: creatorObjId, role: 'admin' as const, joinedAt: new Date(), addedBy: creatorObjId },
      ...memberIds.map((id) => ({
        userId: new Types.ObjectId(id),
        role: 'member' as const,
        joinedAt: new Date(),
        addedBy: creatorObjId,
      })),
    ];

    const group = await Group.create({
      name,
      description,
      pictureUrl,
      createdBy: creatorObjId,
      members,
    });

    const groupId = (group._id as { toString(): string }).toString();

    // Emit to all members
    for (const member of members) {
      await emitGroupEvent('group:member-added', {
        groupId,
        userId: member.userId.toString(),
        addedBy: creatorId,
      });
    }

    return group;
  },

  async addMember(adminId: string, groupId: string, userId: string) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found', 404, 'GROUP_NOT_FOUND');

    const adminMember = group.members.find((m) => m.userId.toString() === adminId);
    if (!adminMember || adminMember.role !== 'admin') {
      throw new AppError('Only admins can add members', 403, 'FORBIDDEN');
    }

    if (group.members.length >= MAX_MEMBERS) {
      throw new AppError('Group has reached maximum capacity', 400, 'GROUP_FULL');
    }

    const alreadyMember = group.members.some((m) => m.userId.toString() === userId);
    if (alreadyMember) {
      throw new AppError('User is already a member', 400, 'ALREADY_MEMBER');
    }

    group.members.push({
      userId: new Types.ObjectId(userId),
      role: 'member',
      joinedAt: new Date(),
      addedBy: new Types.ObjectId(adminId),
    });

    await group.save();

    await emitGroupEvent('group:member-added', {
      groupId,
      userId,
      addedBy: adminId,
    });

    return group;
  },

  async removeMember(adminId: string, groupId: string, userId: string) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found', 404, 'GROUP_NOT_FOUND');

    const adminMember = group.members.find((m) => m.userId.toString() === adminId);
    if (!adminMember || adminMember.role !== 'admin') {
      throw new AppError('Only admins can remove members', 403, 'FORBIDDEN');
    }

    group.members = group.members.filter((m) => m.userId.toString() !== userId);
    await group.save();

    await emitGroupEvent('group:member-removed', { groupId, userId });

    return group;
  },

  async updateGroup(adminId: string, groupId: string, data: unknown) {
    const parsed = UpdateGroupSchema.safeParse(data);
    if (!parsed.success) {
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR');
    }

    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found', 404, 'GROUP_NOT_FOUND');

    const adminMember = group.members.find((m) => m.userId.toString() === adminId);
    if (!adminMember || adminMember.role !== 'admin') {
      throw new AppError('Only admins can update the group', 403, 'FORBIDDEN');
    }

    const updated = await Group.findByIdAndUpdate(groupId, parsed.data, { new: true });

    await emitGroupEvent('group:updated', {
      groupId,
      ...parsed.data,
    });

    return updated;
  },

  async getGroup(groupId: string) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found', 404, 'GROUP_NOT_FOUND');
    return group;
  },

  async leaveGroup(userId: string, groupId: string) {
    const group = await Group.findById(groupId);
    if (!group) throw new AppError('Group not found', 404, 'GROUP_NOT_FOUND');

    const isMember = group.members.some((m) => m.userId.toString() === userId);
    if (!isMember) throw new AppError('Not a member of this group', 400, 'NOT_MEMBER');

    group.members = group.members.filter((m) => m.userId.toString() !== userId);
    await group.save();

    await emitGroupEvent('group:member-removed', { groupId, userId });

    return group;
  },
};
