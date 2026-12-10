import { io, type Socket } from 'socket.io-client';
import { env } from '../../../config/env';
import { getAccessToken, refreshSession } from '../../auth/session';

/** Socket.io lives at the API origin (/socket.io), not under /v1. */
export const socketUrl = env.apiUrl.replace(/\/v1\/?$/, '');

/**
 * One authenticated socket. The access token goes in the handshake; it is read again on every
 * reconnect, and an auth_error refreshes it before the next try.
 */
export function connectSocket(): Socket {
  const socket = io(socketUrl, {
    transports: ['websocket'],
    auth: (cb) => cb({ token: getAccessToken() ?? '' }),
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
  });
  socket.on('auth_error', () => {
    void refreshSession().then((ok) => {
      if (ok) socket.connect();
    });
  });
  return socket;
}
