/** ISO timestamp `minutes` before now. Mock data is relative so it always looks fresh. */
export const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

export const daysAgo = (days: number): string => minutesAgo(days * 24 * 60);

export const minutesFromNow = (minutes: number): string => minutesAgo(-minutes);
