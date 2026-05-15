import { Call } from '../../models/Call';
import { redis } from '../../config/redis';
import { AppError } from '../../types/errors';

const CALL_TIMEOUT_SECONDS = 30;

async function getIO() {
  try {
    const { getIO: _getIO } = await import('../../socket/index');
    return _getIO();
  } catch {
    return null;
  }
}

export interface RTCSignal {
  type: 'offer' | 'answer' | 'ice-candidate';
  sdp?: { type: string; sdp?: string };
  candidate?: { candidate?: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

export const CallService = {
  async initiateCall(callerId: string, calleeId: string, type: 'audio' | 'video'): Promise<string> {
    const call = await Call.create({
      callerId,
      calleeId,
      type,
      status: 'ringing',
    });

    const callId = (call._id as { toString(): string }).toString();

    // Set timeout key in Redis
    await redis.setex(`call:timeout:${callId}`, CALL_TIMEOUT_SECONDS, '1');

    // Emit to callee
    const io = await getIO();
    if (io) {
      io.of('/call').to(calleeId).emit('call:incoming', {
        callId,
        callerId,
        type,
      });
    }

    // Schedule missed call after timeout
    setTimeout(async () => {
      const exists = await redis.get(`call:timeout:${callId}`);
      if (exists) {
        await Call.findByIdAndUpdate(callId, { status: 'missed' });
        await redis.del(`call:timeout:${callId}`);
        const _io = await getIO();
        if (_io) {
          _io.of('/call').to(callerId).emit('call:missed', { callId });
          _io.of('/call').to(calleeId).emit('call:missed', { callId });
        }
      }
    }, CALL_TIMEOUT_SECONDS * 1000);

    return callId;
  },

  async acceptCall(callId: string, calleeId: string): Promise<void> {
    const call = await Call.findById(callId);
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');
    if (call.calleeId.toString() !== calleeId) {
      throw new AppError('Unauthorized', 403, 'FORBIDDEN');
    }

    await Call.findByIdAndUpdate(callId, { status: 'active', startedAt: new Date() });
    await redis.del(`call:timeout:${callId}`);

    const io = await getIO();
    if (io) {
      io.of('/call').to(call.callerId.toString()).emit('call:accepted', { callId });
    }
  },

  async declineCall(callId: string, calleeId: string): Promise<void> {
    const call = await Call.findById(callId);
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');
    if (call.calleeId.toString() !== calleeId) {
      throw new AppError('Unauthorized', 403, 'FORBIDDEN');
    }

    await Call.findByIdAndUpdate(callId, { status: 'declined' });
    await redis.del(`call:timeout:${callId}`);

    const io = await getIO();
    if (io) {
      io.of('/call').to(call.callerId.toString()).emit('call:declined', { callId });
    }
  },

  async endCall(callId: string, userId: string): Promise<void> {
    const call = await Call.findById(callId);
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');

    const endedAt = new Date();
    const durationSeconds = call.startedAt
      ? Math.floor((endedAt.getTime() - call.startedAt.getTime()) / 1000)
      : 0;

    await Call.findByIdAndUpdate(callId, {
      status: 'ended',
      endedAt,
      durationSeconds,
    });

    await redis.del(`call:timeout:${callId}`);

    const otherUserId = call.callerId.toString() === userId
      ? call.calleeId.toString()
      : call.callerId.toString();

    const io = await getIO();
    if (io) {
      io.of('/call').to(call.callerId.toString()).emit('call:ended', { callId, duration: durationSeconds });
      io.of('/call').to(call.calleeId.toString()).emit('call:ended', { callId, duration: durationSeconds });
    }

    void otherUserId; // used above
  },

  async relaySignal(callId: string, fromUserId: string, signal: RTCSignal): Promise<void> {
    const call = await Call.findById(callId);
    if (!call) throw new AppError('Call not found', 404, 'CALL_NOT_FOUND');

    const toUserId = call.callerId.toString() === fromUserId
      ? call.calleeId.toString()
      : call.callerId.toString();

    const io = await getIO();
    if (io) {
      const eventName = signal.type === 'offer'
        ? 'webrtc:offer'
        : signal.type === 'answer'
          ? 'webrtc:answer'
          : 'webrtc:ice-candidate';

      io.of('/call').to(toUserId).emit(eventName, { callId, ...signal });
    }
  },
};
