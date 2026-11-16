import { io } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL?.trim() || undefined;

// Supports both same-origin local/Node servers and separate cloud backend URL via VITE_SOCKET_URL
export const socket = io(socketUrl, {
  path: '/socket.io/',
  transports: ['polling', 'websocket'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  timeout: 10000,
});
