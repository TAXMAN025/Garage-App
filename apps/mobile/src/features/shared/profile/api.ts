import type { Me, OtpSendResult } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerUser, mockResponse } from '../../../mocks';
import { DEV_OTP } from '../../auth/api';
import { ApiError } from '@garage/api-client';
import { useAuthStore } from '../../auth/store';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** Mock "me" built from the signed-in session and the mock customer. */
let mockMe: Me | null = null;
const getMockMe = (): Me => {
  const session = useAuthStore.getState().session;
  mockMe ??= {
    id: session?.userId ?? customerUser.id,
    role: session?.role ?? 'customer',
    name: session?.name ?? customerUser.name,
    phone: customerUser.phone,
    email: customerUser.email,
    phoneVerifiedAt: customerUser.phoneVerified ? new Date().toISOString() : null,
    emailVerifiedAt: customerUser.emailVerified ? new Date().toISOString() : null,
  };
  return mockMe;
};
/** Tests: forget the cached mock profile. */
export const resetMockMe = (patch?: Partial<Me>) => {
  mockMe = null;
  if (patch) mockMe = { ...getMockMe(), ...patch };
};

/** GET /v1/me: the signed-in account (phone, email, verification). */
export function useMe() {
  const userId = useAuthStore((s) => s.session?.userId);
  return useQuery({
    queryKey: [...queryKeys.me, userId],
    enabled: !!userId,
    queryFn: () =>
      fromSource<Me>({
        feature: 'profile',
        mock: () => mockResponse({ ...getMockMe() }),
        api: () => http.get('/me'),
      }),
  });
}

function useMeMutation<V>(fn: (v: V) => Promise<Me>) {
  const qc = useQueryClient();
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  return useMutation({
    mutationFn: fn,
    onSuccess: (me) => {
      qc.setQueryData([...queryKeys.me, me.id], me);
      if (session && me.name && me.name !== session.name) signIn({ ...session, name: me.name });
    },
  });
}

/** PATCH /v1/me */
export function useUpdateName() {
  return useMeMutation((name: string) =>
    fromSource<Me>({
      feature: 'profile',
      mock: () => mockResponse(Object.assign(getMockMe(), { name })),
      api: () => http.patch('/me', { name }),
    }),
  );
}

/** POST /v1/me/phone/otp */
export function sendPhoneOtp(phone: string): Promise<OtpSendResult> {
  return fromSource<OtpSendResult>({
    feature: 'profile',
    mock: () => mockResponse({ expiresIn: 300, resendIn: 30 }),
    api: () => http.post('/me/phone/otp', { phone }),
  });
}

/** POST /v1/me/phone/verify */
export function useVerifyPhone() {
  return useMeMutation(({ phone, code }: { phone: string; code: string }) =>
    fromSource<Me>({
      feature: 'profile',
      mock: () => {
        if (code !== DEV_OTP)
          return Promise.reject(new ApiError(401, { message: 'Wrong code. Try again.' }));
        return mockResponse(
          Object.assign(getMockMe(), { phone, phoneVerifiedAt: new Date().toISOString() }),
        );
      },
      api: () => http.post('/me/phone/verify', { phone, code }),
    }),
  );
}
