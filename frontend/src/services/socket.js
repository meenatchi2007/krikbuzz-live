import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

export function createMatchSocket(matchId, getSinceSeq = () => 0) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('krikbuzz_token') : null;

  const socket = io(SOCKET_URL, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    auth: token ? { token } : {},
    query: {
      matchId,
      since: getSinceSeq(),
    },
  });

  // On every reconnect, re-authenticate user room and replay missed balls from last seq
  socket.on('connect', () => {
    const freshToken = typeof window !== 'undefined' ? localStorage.getItem('krikbuzz_token') : null;
    if (freshToken) {
      socket.emit('auth', { token: freshToken });
    }
    const since = getSinceSeq();
    if (matchId) {
      socket.emit('subscribe', { matchId, since });
    }
  });

  return socket;
}
