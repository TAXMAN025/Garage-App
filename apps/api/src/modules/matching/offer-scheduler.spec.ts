import { InProcessOfferScheduler } from './offer-scheduler.js';

describe('InProcessOfferScheduler', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('fires the handler once the delay passes', async () => {
    const s = new InProcessOfferScheduler();
    const fired: string[] = [];
    s.start(async (jobId, attempt) => void fired.push(`${jobId}:${attempt}`));
    await s.schedule('job-1', 1, 45_000);
    vi.advanceTimersByTime(44_999);
    expect(fired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(fired).toEqual(['job-1:1']);
  });

  it('keeps one pending expiry per job (a new round replaces the old one)', async () => {
    const s = new InProcessOfferScheduler();
    const fired: string[] = [];
    s.start(async (jobId, attempt) => void fired.push(`${jobId}:${attempt}`));
    await s.schedule('job-1', 1, 1000);
    await s.schedule('job-1', 2, 1000);
    vi.advanceTimersByTime(1000);
    expect(fired).toEqual(['job-1:2']);
  });

  it('cancel and close drop pending expiries; a failing handler is logged, not thrown', async () => {
    const s = new InProcessOfferScheduler();
    const fired: string[] = [];
    s.start(async (jobId) => {
      fired.push(jobId);
      throw new Error('db down');
    });
    await s.schedule('job-1', 1, 1000);
    await s.schedule('job-2', 1, 1000);
    await s.cancel('job-1');
    vi.advanceTimersByTime(1000);
    expect(fired).toEqual(['job-2']);
    await s.schedule('job-3', 1, 1000);
    await s.close();
    vi.advanceTimersByTime(1000);
    expect(fired).toEqual(['job-2']);
  });
});
