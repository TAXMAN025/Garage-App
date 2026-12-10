import {
  type JobMechanicLocationPayload,
  type JobStatusChangedPayload,
  SocketEvents,
} from '@garage/api-client';
import type { Job } from '@garage/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { queryKeys } from '../../../services/queryKeys';
import { acquireSocket } from '../../../services/realtime';
import { jobsLive, useActiveJob } from './api';

/** Statuses with nothing left to follow live. */
const DONE = new Set<Job['status']>(['paid', 'cancelled', 'no_mechanic']);
export const LIVE_JOB_KEY = [...queryKeys.activeJob, 'live'] as const;

/**
 * Customer side of live tracking (live "jobs" feature): while there is a current job, keep a
 * socket in that job's room, refresh on job:status, and move the mechanic marker and ETA on
 * job:mechanic_location without a refetch. Polling in useActiveJob stays as the fallback.
 */
export function JobRealtime() {
  const live = jobsLive();
  const { data: job } = useActiveJob();
  const qc = useQueryClient();
  const jobId = live && job && !DONE.has(job.status) ? job.id : null;

  useEffect(() => {
    if (!jobId) return;
    const { socket, release } = acquireSocket();
    const join = () => socket.emit(SocketEvents.JobSubscribe, { jobId });
    if (socket.connected) join();
    socket.on('connect', join); // and again after every reconnect

    const onStatus = (e: JobStatusChangedPayload) => {
      if (e.jobId !== jobId) return;
      void qc.invalidateQueries({ queryKey: queryKeys.activeJob });
      void qc.invalidateQueries({ queryKey: queryKeys.job(jobId) });
      void qc.invalidateQueries({ queryKey: queryKeys.quote(jobId) });
    };
    const onLocation = (p: JobMechanicLocationPayload) => {
      if (p.jobId !== jobId) return;
      qc.setQueryData<Job | null>(LIVE_JOB_KEY, (j) =>
        j && j.id === p.jobId
          ? {
              ...j,
              mechanicLocation: { lat: p.lat, lng: p.lng, at: p.at },
              etaMinutes: p.etaMinutes,
              distanceM: p.distanceM,
            }
          : j,
      );
    };
    socket.on(SocketEvents.JobStatusChanged, onStatus);
    socket.on(SocketEvents.JobMechanicLocation, onLocation);
    return () => {
      socket.emit(SocketEvents.JobUnsubscribe, { jobId });
      socket.off('connect', join);
      socket.off(SocketEvents.JobStatusChanged, onStatus);
      socket.off(SocketEvents.JobMechanicLocation, onLocation);
      release();
    };
  }, [jobId, qc]);

  return null;
}
