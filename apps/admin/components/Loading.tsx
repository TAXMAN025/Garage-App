'use client';

import { Button, Card } from './ui';

/** Loading and error states for API-backed pages. */
export function LoadState({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <Card title="Couldn't load">
        <p className="text-danger">{error}</p>
        <Button variant="secondary" size="sm" className="self-start" onClick={onRetry}>
          Try again
        </Button>
      </Card>
    );
  }
  if (loading)
    return (
      <p className="text-textSecondary" aria-busy="true">
        Loading…
      </p>
    );
  return null;
}
