import { restoreSession } from '../src/features/auth/session';

/**
 * restoreSession must only sign out when the API rejects the refresh token;
 * offline or server errors keep the stored login.
 */
const mockClearTokens = jest.fn(async () => undefined);

jest.mock('../src/config/env', () => ({
  env: { apiUrl: 'http://api.test/v1', useMockAuth: false },
}));
jest.mock('../src/services/tokenStorage', () => ({
  tokenStorage: {
    loadRefreshToken: async () => 'stored-refresh',
    saveRefreshToken: async () => undefined,
    clear: () => mockClearTokens(),
  },
}));

const reply = (status: number, body: unknown) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as Response);

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  mockClearTokens.mockClear();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

it('keeps the login and reports offline when the API is unreachable', async () => {
  fetchMock.mockRejectedValue(new TypeError('Network request failed'));
  await expect(restoreSession()).resolves.toEqual({ kind: 'offline' });
  expect(mockClearTokens).not.toHaveBeenCalled();
});

it('keeps the login on a server error (5xx)', async () => {
  fetchMock.mockImplementation(() => reply(503, { message: 'Database unavailable' }));
  await expect(restoreSession()).resolves.toEqual({ kind: 'offline' });
  expect(mockClearTokens).not.toHaveBeenCalled();
});

it('signs out when the refresh token is rejected', async () => {
  fetchMock.mockImplementation(() => reply(401, { message: 'Invalid refresh token' }));
  await expect(restoreSession()).resolves.toEqual({ kind: 'signedOut' });
  expect(mockClearTokens).toHaveBeenCalled();
});

it('restores the session when refresh and /me succeed', async () => {
  fetchMock.mockImplementation((url: string) =>
    url.endsWith('/auth/refresh')
      ? reply(200, { accessToken: 'a', refreshToken: 'r' })
      : reply(200, { id: 'u1', role: 'customer', name: 'Test' }),
  );
  await expect(restoreSession()).resolves.toEqual({
    kind: 'session',
    session: { userId: 'u1', name: 'Test', role: 'customer' },
  });
});
