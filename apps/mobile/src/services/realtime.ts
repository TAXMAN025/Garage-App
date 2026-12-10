import { io, type Socket } from 'socket.io-client';
import { env } from '../config/env';
import { getAccessToken, onSignOut, refreshSession } from '../features/auth/session';

/** Socket.io lives at the API origin (/socket.io), not under /v1. */
export const socketUrl = env.apiUrl.replace(/\/v1\/?$/, '');

let socket: Socket | null = null;
let users = 0;

function create(): Socket {
  const s = io(socketUrl, {
    transports: ['websocket'],
    // Read again on every reconnect, so a refreshed access token is used.
    auth: (cb) => cb({ token: getAccessToken() ?? '' }),
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
  });
  s.on('auth_error', () => {
    void refreshSession().then((ok) => {
      if (ok) s.connect();
    });
  });
  return s;
}

/**
 * One authenticated socket shared by everything that needs live updates (the mechanic's
 * dispatch, the customer's job tracking). Each user calls release() when done; the last one
 * disconnects it.
 */
export function acquireSocket(): { socket: Socket; release: () => void } {
  socket ??= create();
  users++;
  let released = false;
  return {
    socket,
    release: () => {
      if (released) return;
      released = true;
      users--;
      if (users === 0) {
        socket?.disconnect();
        socket = null;
      }
    },
  };
}

/** Disconnect on sign-out whatever holds it. */
export function closeSocket(): void {
  socket?.disconnect();
  socket = null;
  users = 0;
}

onSignOut(closeSocket);
