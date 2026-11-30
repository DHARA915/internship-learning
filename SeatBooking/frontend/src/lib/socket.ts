import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

/**
 * One Socket.IO connection for the whole app (live seat updates).
 * In development Vite proxies /socket.io to the backend; VITE_SOCKET_URL can point elsewhere.
 */
export function getSocket(): Socket {
  socket ??= io(import.meta.env.VITE_SOCKET_URL || undefined, { transports: ['websocket', 'polling'] });
  return socket;
}
