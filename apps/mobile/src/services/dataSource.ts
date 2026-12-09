import { env } from '../config/env';

/**
 * Every feature hook fetches through this: mocks when USE_MOCKS=true, the API otherwise.
 * Backend prompts swap screens over by implementing the `api` side only.
 */
export function fromSource<T>(sources: {
  mock: () => Promise<T>;
  api: () => Promise<T>;
}): Promise<T> {
  return env.useMocks ? sources.mock() : sources.api();
}
