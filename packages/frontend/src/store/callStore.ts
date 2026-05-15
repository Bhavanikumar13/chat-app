import { create } from 'zustand';

export interface CallInfo {
  callId: string;
  callerId: string;
  calleeId: string;
  type: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'declined' | 'missed';
  startedAt?: Date;
  callerName?: string;
  callerAvatar?: string;
}

interface CallState {
  activeCall: CallInfo | null;
  incomingCall: CallInfo | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isAudioMuted: boolean;
  isVideoOff: boolean;

  setActiveCall: (call: CallInfo | null) => void;
  setIncomingCall: (call: CallInfo | null) => void;
  clearCall: () => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setRemoteStream: (stream: MediaStream | null) => void;
  setAudioMuted: (muted: boolean) => void;
  setVideoOff: (off: boolean) => void;
}

export const useCallStore = create<CallState>((set) => ({
  activeCall: null,
  incomingCall: null,
  localStream: null,
  remoteStream: null,
  isAudioMuted: false,
  isVideoOff: false,

  setActiveCall: (call) => set({ activeCall: call }),

  setIncomingCall: (call) => set({ incomingCall: call }),

  clearCall: () =>
    set({
      activeCall: null,
      incomingCall: null,
      localStream: null,
      remoteStream: null,
      isAudioMuted: false,
      isVideoOff: false,
    }),

  setLocalStream: (stream) => set({ localStream: stream }),

  setRemoteStream: (stream) => set({ remoteStream: stream }),

  setAudioMuted: (muted) => set({ isAudioMuted: muted }),

  setVideoOff: (off) => set({ isVideoOff: off }),
}));
