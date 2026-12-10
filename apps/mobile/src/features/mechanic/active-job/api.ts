import type { Job, PresignedUpload, Quote } from '@garage/shared-types';
import type { DiagnosisInput, EscalateInput, QuoteSendInput } from '@garage/validation';
import { http } from '../../../services/http';

/** Real API calls for the mechanic's job flow (LIVE_FEATURES "dispatch"). */
export const mechanicJobApi = {
  arrived: (jobId: string) => http.post<Job>(`/mechanic/jobs/${jobId}/arrived`, {}),
  start: (jobId: string, code: string) => http.post<Job>(`/mechanic/jobs/${jobId}/start`, { code }),
  saveDiagnosis: (jobId: string, input: DiagnosisInput) =>
    http.put<Job>(`/mechanic/jobs/${jobId}/diagnosis`, input),
  /** Upload one diagnosis photo to private storage; returns its key. */
  async uploadPhoto(jobId: string, uri: string): Promise<string> {
    const contentType = /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
    const target = await http.post<PresignedUpload>(`/mechanic/jobs/${jobId}/uploads`, {
      contentType,
    });
    const file = await (await fetch(uri)).blob();
    const res = await fetch(target.url, { method: 'PUT', headers: target.headers, body: file });
    if (!res.ok) throw new Error('A photo failed to upload. Check your connection and try again.');
    return target.key;
  },
};

/** The API's error code (e.g. too_far, wrong_code), if any. */
export const apiErrorCode = (e: unknown): string | undefined =>
  (e as { body?: { code?: string } } | null)?.body?.code;

export const mechanicQuoteApi = {
  send: (jobId: string, input: QuoteSendInput) =>
    http.post<Quote>(`/mechanic/jobs/${jobId}/quotes`, input),
  latest: async (jobId: string) => {
    const q = await http.get<Quote | null>(`/mechanic/jobs/${jobId}/quotes/latest`);
    return q && 'id' in q ? q : null;
  },
  closeWithVisitFee: (jobId: string) =>
    http.post<void>(`/mechanic/jobs/${jobId}/close-visit-fee`, {}),
  escalate: (jobId: string, input: EscalateInput) =>
    http.post<{ childJobId: string }>(`/mechanic/jobs/${jobId}/escalate`, input),
};
