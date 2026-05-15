import { Namespace, Socket } from 'socket.io';

import { CallService } from '../services/call/call.service';

interface SDPPayload {
  type: string;
  sdp?: string;
}

interface ICECandidate {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}

export function registerCallHandlers(namespace: Namespace, socket: Socket, userId: string): void {
  // call:invite
  socket.on('call:invite', async (data: { calleeId: string; type: 'audio' | 'video' }) => {
    try {
      const callId = await CallService.initiateCall(userId, data.calleeId, data.type);
      socket.emit('call:initiated', { callId });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // call:accept
  socket.on('call:accept', async (data: { callId: string }) => {
    try {
      await CallService.acceptCall(data.callId, userId);
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // call:decline
  socket.on('call:decline', async (data: { callId: string }) => {
    try {
      await CallService.declineCall(data.callId, userId);
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // call:end
  socket.on('call:end', async (data: { callId: string }) => {
    try {
      await CallService.endCall(data.callId, userId);
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // webrtc:offer
  socket.on('webrtc:offer', async (data: { callId: string; sdp: SDPPayload }) => {
    try {
      await CallService.relaySignal(data.callId, userId, { type: 'offer', sdp: data.sdp });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // webrtc:answer
  socket.on('webrtc:answer', async (data: { callId: string; sdp: SDPPayload }) => {
    try {
      await CallService.relaySignal(data.callId, userId, { type: 'answer', sdp: data.sdp });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // webrtc:ice-candidate
  socket.on('webrtc:ice-candidate', async (data: { callId: string; candidate: ICECandidate }) => {
    try {
      await CallService.relaySignal(data.callId, userId, { type: 'ice-candidate', candidate: data.candidate });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });

  // call:media-toggle
  socket.on('call:media-toggle', async (data: { callId: string; track: 'audio' | 'video'; enabled: boolean }) => {
    try {
      const call = await import('../models/Call').then((m) => m.Call.findById(data.callId));
      if (!call) return;

      const otherUserId = call.callerId.toString() === userId
        ? call.calleeId.toString()
        : call.callerId.toString();

      namespace.to(otherUserId).emit('call:media-toggle', {
        callId: data.callId,
        userId,
        track: data.track,
        enabled: data.enabled,
      });
    } catch (err) {
      socket.emit('error', { message: (err as Error).message });
    }
  });
}
