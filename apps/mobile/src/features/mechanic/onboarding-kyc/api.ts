import type { MechanicProfile, PresignedUpload } from '@garage/shared-types';
import type { KycSubmitInput, KycUploadRequest } from '@garage/validation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mockResponse, pendingMechanicProfile } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export type UploadPurpose = KycUploadRequest['purpose'];

const contentTypeFor = (uri: string, fallback?: string): KycUploadRequest['contentType'] => {
  const t = fallback ?? '';
  if (t === 'image/png' || /\.png$/i.test(uri)) return 'image/png';
  if (t === 'image/webp' || /\.webp$/i.test(uri)) return 'image/webp';
  return 'image/jpeg';
};

/**
 * Upload a picked photo straight to private storage: ask the API for a presigned PUT, then send the
 * file body there. Returns the storage key that KYC submit references. The file never passes through
 * our database and is never public.
 */
export function uploadKycFile(
  purpose: UploadPurpose,
  uri: string,
  mimeType?: string,
): Promise<string> {
  return fromSource<string>({
    feature: 'kyc',
    mock: () => mockResponse(`kyc/mock/${purpose}-${Date.now()}.jpg`),
    api: async () => {
      const contentType = contentTypeFor(uri, mimeType);
      const target = await http.post<PresignedUpload>('/mechanic/kyc/uploads', {
        purpose,
        contentType,
      });
      const file = await (await fetch(uri)).blob();
      const res = await fetch(target.url, { method: 'PUT', headers: target.headers, body: file });
      if (!res.ok) throw new Error('Upload failed. Check your connection and try again.');
      return target.key;
    },
  });
}

/** POST /v1/mechanic/kyc: submit or resubmit for review. */
export function useSubmitKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: KycSubmitInput) =>
      fromSource<MechanicProfile>({
        feature: 'kyc',
        mock: () =>
          mockResponse({ ...pendingMechanicProfile, name: input.name, kycStatus: 'submitted' }),
        api: () => http.post('/mechanic/kyc', input),
      }),
    onSuccess: (profile) =>
      qc.setQueryData([...queryKeys.mechanicProfile, profile.kycStatus], profile),
  });
}

/** DELETE /v1/mechanic/signup: undo a sign-up that was never submitted, freeing the number. */
export function cancelMechanicSignup(): Promise<void> {
  return fromSource<void>({
    feature: 'kyc',
    mock: () => mockResponse(undefined),
    api: () => http.delete<void>('/mechanic/signup'),
  });
}
