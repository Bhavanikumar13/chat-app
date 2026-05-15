import api from './api';
import { callSocket } from './socket.service';
import { useCallStore } from '../store/callStore';

let peerConnection: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;

async function getTurnCredentials(): Promise<RTCIceServer[]> {
  try {
    const response = await api.get('/api/calls/turn-credentials');
    return response.data.iceServers || [];
  } catch {
    // Fallback to Google STUN if TURN fetch fails
    return [{ urls: 'stun:stun.l.google.com:19302' }];
  }
}

function createPeerConnection(iceServers: RTCIceServer[]): RTCPeerConnection {
  const pc = new RTCPeerConnection({ iceServers });

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      const { activeCall } = useCallStore.getState();
      if (activeCall) {
        callSocket.emit('webrtc:ice-candidate', {
          callId: activeCall.callId,
          candidate: event.candidate,
        });
      }
    }
  };

  pc.ontrack = (event) => {
    const [remoteStream] = event.streams;
    useCallStore.getState().setRemoteStream(remoteStream);
  };

  pc.onconnectionstatechange = () => {
    console.log('[WebRTC] Connection state:', pc.connectionState);
  };

  return pc;
}

/**
 * Initiate a call to a callee.
 */
export async function startCall(
  calleeId: string,
  type: 'audio' | 'video',
): Promise<void> {
  const iceServers = await getTurnCredentials();
  peerConnection = createPeerConnection(iceServers);

  // Get local media
  localStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: type === 'video',
  });

  useCallStore.getState().setLocalStream(localStream);

  localStream.getTracks().forEach((track) => {
    peerConnection!.addTrack(track, localStream!);
  });

  // Emit call invite via socket
  callSocket.emit('call:invite', { calleeId, type });
}

/**
 * Handle an incoming SDP offer — create and send an answer.
 */
export async function handleOffer(callId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
  if (!peerConnection) {
    const iceServers = await getTurnCredentials();
    peerConnection = createPeerConnection(iceServers);

    // Get local media for the callee side
    const { activeCall } = useCallStore.getState();
    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: activeCall?.type === 'video',
    });

    useCallStore.getState().setLocalStream(localStream);
    localStream.getTracks().forEach((track) => {
      peerConnection!.addTrack(track, localStream!);
    });
  }

  await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);

  callSocket.emit('webrtc:answer', { callId, sdp: answer });
}

/**
 * Handle an SDP answer from the remote peer.
 */
export async function handleAnswer(sdp: RTCSessionDescriptionInit): Promise<void> {
  if (peerConnection) {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
  }
}

/**
 * Add an ICE candidate from the remote peer.
 */
export async function handleIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
  if (peerConnection) {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  }
}

/**
 * Toggle the local audio track mute state.
 */
export function toggleAudio(): boolean {
  if (!localStream) return false;
  const audioTrack = localStream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.enabled = !audioTrack.enabled;
    useCallStore.getState().setAudioMuted(!audioTrack.enabled);
    return !audioTrack.enabled;
  }
  return false;
}

/**
 * Toggle the local video track enabled state.
 */
export function toggleVideo(): boolean {
  if (!localStream) return false;
  const videoTrack = localStream.getVideoTracks()[0];
  if (videoTrack) {
    videoTrack.enabled = !videoTrack.enabled;
    useCallStore.getState().setVideoOff(!videoTrack.enabled);
    return !videoTrack.enabled;
  }
  return false;
}

/**
 * End the current call and clean up resources.
 */
export function endCall(): void {
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
  }

  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }

  const { activeCall } = useCallStore.getState();
  if (activeCall) {
    callSocket.emit('call:end', { callId: activeCall.callId });
  }

  useCallStore.getState().clearCall();
}
