import { type JobOfferClosedPayload, SocketEvents } from '@garage/api-client';
import { formatPaise, type JobOffer, type LocationAck } from '@garage/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { Socket } from 'socket.io-client';
import { navigationRef } from '../../../app/navigation/navigationRef';
import { env } from '../../../config/env';
import { isLive } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { useAvailability } from '../availability';
import { dispatchApi } from './api';
import { dispatchNative, type NativeFix } from './native';
import { checkPermission } from './permissions';
import { connectSocket } from './socket';

/** Seconds between fixes sent to the API (CLAUDE.md: every 3–5 s). */
export const SEND_EVERY_MS = 4000;
/** Dev stand-in for GPS (MOCK_MECHANIC_LOCATION): about 1 km north of the customer mock pin. */
export const MOCK_MECHANIC_POINT = { lat: 21.2075, lng: 72.7908 };

const onOfferScreen = () => navigationRef.getCurrentRoute()?.name === 'IncomingOffer';

function openOffer() {
  if (navigationRef.isReady() && !onOfferScreen())
    navigationRef.navigate('Mechanic', { screen: 'IncomingOffer' });
}

/**
 * Runs while the mechanic navigator is mounted (live "dispatch" feature only). While online it
 * keeps the Android foreground location service and a socket running, streams a fix every ~4 s
 * (socket, HTTP fallback), and turns incoming offers into the full-screen popup, or into a
 * full-screen notification when the app is in the background.
 */
export function DispatchController() {
  const isOnline = useAvailability((s) => s.isOnline);
  const setOnline = useAvailability((s) => s.setOnline);
  const setClosedOffer = useAvailability((s) => s.setClosedOffer);
  const queryClient = useQueryClient();
  const live = isLive('dispatch');
  const socketRef = useRef<Socket | null>(null);

  // On start: the server is the source of truth for online (the app may have been killed).
  useEffect(() => {
    if (!live) return;
    void (async () => {
      try {
        const a = await dispatchApi.availability();
        if (a.online && (await checkPermission('location')) !== 'granted') {
          await dispatchApi.setAvailability({ online: false });
          setOnline(false);
          return;
        }
        setOnline(a.online);
      } catch {
        // Offline network at launch: stay offline locally.
      }
    })();
  }, [live, setOnline]);

  useEffect(() => {
    if (!live || !isOnline) return;
    let stopped = false;
    let lastSent = 0;
    const socket = connectSocket();
    socketRef.current = socket;

    const goneOffline = () => {
      if (stopped) return;
      setOnline(false);
    };

    const send = async (fix: NativeFix) => {
      const now = Date.now();
      if (now - lastSent < SEND_EVERY_MS - 500) return;
      lastSent = now;
      const p = env.mockMechanicLocation ? MOCK_MECHANIC_POINT : { lat: fix.lat, lng: fix.lng };
      const body = {
        ...p,
        ...(fix.accuracyM !== undefined && { accuracyM: Math.min(fix.accuracyM, 100_000) }),
        ...(fix.heading !== undefined && { heading: fix.heading }),
        ...(fix.speedMps !== undefined && { speedMps: fix.speedMps }),
      };
      if (socket.connected) {
        try {
          const ack = (await socket
            .timeout(5000)
            .emitWithAck(SocketEvents.MechanicLocation, body)) as LocationAck;
          if (!ack.ok && ack.error === 'not_online') goneOffline();
          return;
        } catch {
          // No ack in time: fall through to HTTP.
        }
      }
      try {
        await dispatchApi.sendLocation(body);
      } catch (e) {
        if ((e as { status?: number }).status === 409) goneOffline();
      }
    };

    const onOffer = (offer: JobOffer) => {
      queryClient.setQueryData(queryKeys.incomingOffer, offer);
      if (AppState.currentState === 'active') {
        openOffer();
      } else {
        dispatchNative.showOffer(
          offer.id,
          `New job · earn ${formatPaise(offer.estEarning)}`,
          `${offer.job.service.name} · ${(offer.distanceM / 1000).toFixed(1)} km away · tap to view`,
          Date.parse(offer.expiresAt),
        );
      }
    };

    const onClosed = (c: JobOfferClosedPayload) => {
      dispatchNative.cancelOffer(c.offerId);
      const current = queryClient.getQueryData<JobOffer | null>(queryKeys.incomingOffer);
      if (current?.id === c.offerId) queryClient.setQueryData(queryKeys.incomingOffer, null);
      setClosedOffer(c);
    };

    socket.on(SocketEvents.JobOffer, onOffer);
    socket.on(SocketEvents.JobOfferClosed, onClosed);

    const unsubscribeFix = dispatchNative.onLocation((fix) => void send(fix));
    dispatchNative.startOnline().catch(() => {
      // Couldn't start the service (e.g. permission revoked): go offline rather than pretend.
      void dispatchApi.setAvailability({ online: false }).finally(goneOffline);
    });

    // Back in the foreground (e.g. from the offer notification): show any open offer.
    const checkOffer = async () => {
      try {
        const offer = await http.get<JobOffer | null>('/mechanic/offers/current');
        queryClient.setQueryData(queryKeys.incomingOffer, offer ?? null);
        if (offer) openOffer();
      } catch {
        // ignore; the socket will deliver the next one
      }
    };
    void checkOffer();
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active') void checkOffer();
    });

    return () => {
      stopped = true;
      appState.remove();
      unsubscribeFix();
      socket.off(SocketEvents.JobOffer, onOffer);
      socket.off(SocketEvents.JobOfferClosed, onClosed);
      socket.disconnect();
      socketRef.current = null;
      void dispatchNative.stopOnline();
    };
  }, [live, isOnline, queryClient, setOnline, setClosedOffer]);

  return null;
}
