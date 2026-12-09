import type { ReactNode } from 'react';
import { StepHeader } from '../../../components/StepHeader';
import { Button, Screen } from '../../../components/ui';

/** Shared frame for the 6 KYC steps. */
export function KycStep({
  step,
  title,
  children,
  nextLabel = 'Next',
  canNext = true,
  onNext,
  testID,
  loading,
}: {
  step: number;
  title: string;
  children: ReactNode;
  nextLabel?: string;
  canNext?: boolean;
  onNext: () => void;
  testID: string;
  loading?: boolean;
}) {
  return (
    <Screen
      testID={testID}
      footer={
        <Button
          testID={`${testID}-next`}
          label={nextLabel}
          disabled={!canNext}
          loading={loading}
          onPress={onNext}
        />
      }
    >
      <StepHeader step={step} total={6} title={title} />
      {children}
    </Screen>
  );
}
