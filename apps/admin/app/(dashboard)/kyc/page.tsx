'use client';

import type { AdminMechanicDetail, AdminMechanicRow, DocType, Page } from '@garage/shared-types';
import { useState } from 'react';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { since } from '@/lib/format';

const REASONS = [
  'Photo is blurry',
  'Name does not match',
  'Document expired',
  'Wrong document type',
  'Selfie does not match ID',
];

const DOC_LABEL: Record<DocType, string> = {
  aadhaar: 'Aadhaar',
  pan: 'PAN',
  driving_licence: 'Driving licence',
  vehicle_rc: 'Vehicle RC',
  selfie: 'Selfie',
  other: 'Other',
};

type Decision = { status: 'approved' | 'rejected'; reason: string };

function Review({ id, onDone }: { id: string; onDone: (name: string, status: string) => void }) {
  const detail = useApi<AdminMechanicDetail>(`/admin/mechanics/${id}`);
  const notice = useNotice();
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [saving, setSaving] = useState(false);
  const m = detail.data;

  if (!m)
    return <LoadState loading={detail.loading} error={detail.error} onRetry={detail.reload} />;

  const pending = m.documents.filter((d) => d.status === 'pending');
  const set = (docId: string, d: Decision) => setDecisions({ ...decisions, [docId]: d });

  const submit = async (all?: 'approved') => {
    const list = all
      ? pending.map((d) => ({ documentId: d.id, status: 'approved' as const }))
      : Object.entries(decisions).map(([documentId, d]) => ({
          documentId,
          status: d.status,
          ...(d.status === 'rejected' ? { reason: d.reason } : {}),
        }));
    if (!list.length) return notice.show('Mark at least one document', 'danger');
    setSaving(true);
    try {
      const updated = await api<AdminMechanicDetail>(`/admin/mechanics/${m.id}/kyc`, {
        method: 'POST',
        body: { decisions: list },
      });
      onDone(updated.name ?? 'Mechanic', updated.kycStatus);
    } catch (e) {
      notice.show((e as Error).message, 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title={m.name ?? 'Unnamed mechanic'}
      action={<span className="text-caption tabular-nums text-textSecondary">{m.phone}</span>}
    >
      {notice.node}
      <div className="flex flex-wrap gap-g3 text-caption text-textSecondary">
        <span>Area: {m.homeArea ?? '—'}</span>
        <span>· Skills: {m.skills.join(', ') || '—'}</span>
        <span>· Vehicles: {m.vehicleTypes.join(', ') || '—'}</span>
        <span>· Equipment: {m.equipment.join(', ') || 'none'}</span>
        <span>
          · Payout:{' '}
          {m.bank?.accountLast4
            ? `A/c •••• ${m.bank.accountLast4} (${m.bank.ifsc})`
            : (m.bank?.upiId ?? '—')}
        </span>
      </div>
      <div className="grid gap-g3 sm:grid-cols-2 xl:grid-cols-3">
        {m.documents.map((d) => {
          const choice = decisions[d.id];
          return (
            <div
              key={d.id}
              className="flex flex-col gap-g2 rounded-lg border border-border p-g3"
              data-testid={`doc-${d.docType}`}
            >
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-sm bg-bgTint"
              >
                {/* Signed private link (5 min). next/image can't optimise per-request signed URLs. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={d.url}
                  alt={`${DOC_LABEL[d.docType]} of ${m.name ?? 'mechanic'}`}
                  className="aspect-[4/3] w-full object-cover"
                />
              </a>
              <span className="flex items-center justify-between">
                <span className="text-bodyStrong">{DOC_LABEL[d.docType]}</span>
                <StatusPill status={d.status} />
              </span>
              {d.docNumberMasked ? (
                <span className="text-caption tabular-nums text-textSecondary">
                  •••• {d.docNumberMasked}
                </span>
              ) : null}
              {d.rejectionReason ? (
                <span className="text-caption text-danger">{d.rejectionReason}</span>
              ) : null}
              {d.status === 'pending' && m.kycStatus === 'submitted' ? (
                <div className="flex flex-col gap-g2">
                  <div className="flex gap-g2">
                    <Button
                      size="sm"
                      variant={choice?.status === 'approved' ? 'primary' : 'secondary'}
                      onClick={() => set(d.id, { status: 'approved', reason: '' })}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant={choice?.status === 'rejected' ? 'danger' : 'secondary'}
                      onClick={() =>
                        set(d.id, { status: 'rejected', reason: choice?.reason || REASONS[0]! })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                  {choice?.status === 'rejected' ? (
                    <Field label="Reason (the mechanic sees this)">
                      <select
                        className={inputClass}
                        value={choice.reason}
                        onChange={(e) => set(d.id, { status: 'rejected', reason: e.target.value })}
                      >
                        {REASONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {m.kycStatus === 'submitted' ? (
        <div className="flex flex-wrap gap-g3 border-t border-border pt-g4">
          <Button disabled={saving || !pending.length} onClick={() => void submit('approved')}>
            Approve all documents
          </Button>
          <Button
            variant="secondary"
            disabled={saving || !Object.keys(decisions).length}
            onClick={() => void submit()}
          >
            Save decisions ({Object.keys(decisions).length})
          </Button>
        </div>
      ) : (
        <p className="text-caption text-textSecondary">
          KYC is {m.kycStatus}
          {m.kycReviewedBy ? ` · reviewed by ${m.kycReviewedBy}` : ''}.
        </p>
      )}
    </Card>
  );
}

export default function KycPage() {
  const notice = useNotice();
  const queue = useApi<Page<AdminMechanicRow>>('/admin/mechanics?kycStatus=submitted&pageSize=100');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = queue.data?.items ?? [];
  const current = selectedId ?? items[0]?.id ?? null;

  return (
    <>
      <PageHeader
        title="KYC review"
        description="Check documents and approve mechanics. Only the last 4 digits of ID numbers are stored; files open through 5-minute signed links."
      />
      {notice.node}
      <div className="grid gap-g4 lg:grid-cols-[1fr_2fr]">
        <Card title={`Queue · ${queue.data?.total ?? '…'}`}>
          <LoadState loading={queue.loading} error={queue.error} onRetry={queue.reload} />
          {queue.data && items.length === 0 ? (
            <p className="text-textSecondary">Queue is empty.</p>
          ) : null}
          <ul className="flex flex-col gap-g1">
            {items.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => setSelectedId(m.id)}
                  className={`flex w-full items-center justify-between rounded-md px-g3 py-g2 text-left ${m.id === current ? 'bg-selected' : 'hover:bg-bgTint'}`}
                >
                  <span className="flex flex-col">
                    <span className="text-bodyStrong">{m.name ?? m.phone}</span>
                    <span className="text-caption text-textSecondary">
                      {m.homeArea ?? 'Surat'} · {m.pendingDocuments} to check · joined{' '}
                      {since(m.createdAt)}
                    </span>
                  </span>
                  <StatusPill status={m.kycStatus} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {current ? (
          <Review
            key={current}
            id={current}
            onDone={(name, status) => {
              notice.show(
                status === 'approved'
                  ? `${name} approved. They can go online now.`
                  : status === 'rejected'
                    ? `${name} was asked to fix documents.`
                    : `Saved. ${name} is still in review.`,
                status === 'rejected' ? 'danger' : 'success',
              );
              setSelectedId(null);
              queue.reload();
            }}
          />
        ) : (
          <Card title="Nothing selected">
            <p className="text-textSecondary">Pick a mechanic from the queue.</p>
          </Card>
        )}
      </div>
    </>
  );
}
