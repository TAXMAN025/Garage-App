'use client';

import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader } from '@/components/ui';

export default function SettingsPage() {
  const notice = useNotice();
  const [s, setS] = useState({
    offerSeconds: '45',
    radiusSteps: '5, 10, 15',
    offerBatch: '3',
    commission: '15',
    supportPhone: '+91 261 200 0000',
    cancelFeeAfterArrival: '199',
  });
  const set = (k: keyof typeof s) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setS({ ...s, [k]: e.target.value });
  return (
    <>
      <PageHeader
        title="Settings"
        description="Platform rules for Surat."
        actions={<Button onClick={() => notice.show('Settings saved and audited')}>Save</Button>}
      />
      {notice.node}
      <div className="grid gap-g4 lg:grid-cols-2">
        <Card title="Matching">
          <Field label="Offer timeout (seconds)">
            <input
              className={inputClass}
              inputMode="numeric"
              value={s.offerSeconds}
              onChange={set('offerSeconds')}
            />
          </Field>
          <Field
            label="Radius steps (km)"
            hint="Widen the search in these steps, up to the zone max."
          >
            <input className={inputClass} value={s.radiusSteps} onChange={set('radiusSteps')} />
          </Field>
          <Field label="Mechanics per offer batch">
            <input
              className={inputClass}
              inputMode="numeric"
              value={s.offerBatch}
              onChange={set('offerBatch')}
            />
          </Field>
        </Card>
        <Card title="Money">
          <Field label="Default commission %">
            <input
              className={inputClass}
              inputMode="decimal"
              value={s.commission}
              onChange={set('commission')}
            />
          </Field>
          <Field label="Cancellation fee after arrival (₹)">
            <input
              className={inputClass}
              inputMode="numeric"
              value={s.cancelFeeAfterArrival}
              onChange={set('cancelFeeAfterArrival')}
            />
          </Field>
        </Card>
        <Card title="Support">
          <Field label="Support phone">
            <input className={inputClass} value={s.supportPhone} onChange={set('supportPhone')} />
          </Field>
        </Card>
        <Card title="Environment">
          <p className="text-body">
            OTP dev mode is set by the API’s <code>OTP_DEV_MODE</code> env var and can’t be changed
            here. It must be off in production.
          </p>
        </Card>
      </div>
    </>
  );
}
