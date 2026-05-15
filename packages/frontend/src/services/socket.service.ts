import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

const RETRY_DELAYS = [1000, 2000, 4000]; // exponential backoff

function createSocket(namespace: string): Socket {
  const socket = io(`${SOCKET_URL}${namespace}`, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 3,
    reconnectionDelay: RETRY_DELAYS[0],
    reconnectionDelayMax: RETRY_DELAYS[2],
    auth: (cb) => {
      const token = useAuthStore.getState().accessToken;
      cb({ token });
    },
  });

  socket.on('connect_error', (err) => {
    console.error(`[Socket ${namespace}] Connection error:`, err.message);
  });

  socket.on('connect', () => {
    console.log(`[Socket ${namespace}] Connected`);
  });

  socket.on('disconnect', (reason) => {
    console.log(`[Socket ${namespace}] Disconnected:`, reason);
  });

  return socket;
}

export const chatSocket: Socket = createSocket('/chat');
export const presenceSocket: Socket = createSocket('/presence');
export const callSocket: Socket = createSocket('/call');

export function connectSockets(): void {
  chatSocket.connect();
  presenceSocket.connect();
  callSocket.connect();
}

export function disconnectSockets(): void {
  chatSocket.disconnect();
  presenceSocket.disconnect();
  callSocket.disconnect();
}
