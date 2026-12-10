import { JobEventsService, type JobStatusChanged } from './job-events.service.js';

const event: JobStatusChanged = {
  jobId: 'j',
  from: 'accepted',
  to: 'arrived',
  at: 'now',
  customerId: 'c',
  mechanicId: 'm',
  actor: { type: 'mechanic' },
};

describe('JobEventsService', () => {
  it('delivers to subscribers until they unsubscribe', () => {
    const bus = new JobEventsService();
    const got: JobStatusChanged[] = [];
    const off = bus.subscribe((e) => void got.push(e));
    bus.publish(event);
    off();
    bus.publish(event);
    expect(got).toHaveLength(1);
  });

  it('keeps going when a listener throws or rejects', async () => {
    const bus = new JobEventsService();
    const got: string[] = [];
    bus.subscribe(() => {
      throw new Error('sync');
    });
    bus.subscribe(async () => {
      throw new Error('async');
    });
    bus.subscribe(() => void got.push('ok'));
    expect(() => bus.publish(event)).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(got).toEqual(['ok']);
  });

  it('tells created listeners about new bookings, and survives a failing one', async () => {
    const bus = new JobEventsService();
    const got: string[] = [];
    bus.onCreated(async () => {
      throw new Error('boom');
    });
    const off = bus.onCreated((id) => void got.push(id));
    bus.publishCreated('job-1');
    await new Promise((r) => setTimeout(r, 0));
    off();
    bus.publishCreated('job-2');
    await new Promise((r) => setTimeout(r, 0));
    expect(got).toEqual(['job-1']);
  });
});
