'use client';

import type { AdminService, Equipment, Skill } from '@garage/shared-types';
import { useState } from 'react';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { useSession } from '@/lib/session';

type Options = { skills: Skill[]; equipment: Equipment[] };

interface Draft {
  name: string;
  description: string;
  sortOrder: string;
  skillIds: string[];
  needsEquipmentId: string;
}

const draftOf = (s?: AdminService): Draft => ({
  name: s?.name ?? '',
  description: s?.description ?? '',
  sortOrder: s?.sortOrder === null || s?.sortOrder === undefined ? '' : String(s.sortOrder),
  skillIds: s?.requiredSkills.map((k) => k.id) ?? [],
  needsEquipmentId: s?.needsEquipment?.id ?? '',
});

function ServiceForm({
  options,
  initial,
  submitLabel,
  withCode,
  onSubmit,
  onCancel,
}: {
  options: Options;
  initial: Draft;
  submitLabel: string;
  withCode?: boolean;
  onSubmit: (d: Draft & { code: string }) => Promise<void>;
  onCancel: () => void;
}) {
  const [d, setD] = useState(initial);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-g3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSubmit({ ...d, code }).finally(() => setBusy(false));
      }}
    >
      {withCode ? (
        <Field label="Code" hint="lower_snake_case, used by the apps; can't be changed later">
          <input
            className={inputClass}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </Field>
      ) : null}
      <Field label="Name">
        <input
          className={inputClass}
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          required
        />
      </Field>
      <Field label="Description">
        <input
          className={inputClass}
          value={d.description}
          onChange={(e) => setD({ ...d, description: e.target.value })}
        />
      </Field>
      <Field label="Sort order">
        <input
          className={inputClass}
          inputMode="numeric"
          value={d.sortOrder}
          onChange={(e) => setD({ ...d, sortOrder: e.target.value.replace(/\D/g, '') })}
        />
      </Field>
      <fieldset className="flex flex-col gap-g1">
        <legend className="text-label text-textSecondary">Required skills</legend>
        {options.skills.map((k) => (
          <label key={k.id} className="flex items-center gap-g2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={d.skillIds.includes(k.id)}
              onChange={() =>
                setD({
                  ...d,
                  skillIds: d.skillIds.includes(k.id)
                    ? d.skillIds.filter((x) => x !== k.id)
                    : [...d.skillIds, k.id],
                })
              }
            />
            {k.name}
          </label>
        ))}
      </fieldset>
      <Field label="Needs equipment">
        <select
          className={inputClass}
          value={d.needsEquipmentId}
          onChange={(e) => setD({ ...d, needsEquipmentId: e.target.value })}
        >
          <option value="">None</option>
          {options.equipment.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex gap-g2">
        <Button type="submit" disabled={busy || !d.skillIds.length}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

const payload = (d: Draft) => ({
  name: d.name.trim(),
  description: d.description.trim() || null,
  sortOrder: d.sortOrder === '' ? null : Number(d.sortOrder),
  skillIds: d.skillIds,
  needsEquipmentId: d.needsEquipmentId || null,
});

export default function ServicesPage() {
  const notice = useNotice();
  const session = useSession();
  const canEdit = session?.role === 'ops' || session?.role === 'super_admin';
  const services = useApi<AdminService[]>('/admin/services');
  const options = useApi<Options>('/catalogue/options');
  const [editing, setEditing] = useState<string | 'new' | null>(null);

  const save = async (id: string | null, body: object, message: string) => {
    try {
      await api(id ? `/admin/services/${id}` : '/admin/services', {
        method: id ? 'PATCH' : 'POST',
        body,
      });
      notice.show(message);
      setEditing(null);
      services.reload();
    } catch (e) {
      notice.show((e as Error).message, 'danger');
    }
  };

  return (
    <>
      <PageHeader
        title="Services"
        description="What customers can book, and the skills and equipment a mechanic needs to be offered it."
        actions={
          canEdit && editing !== 'new' ? (
            <Button onClick={() => setEditing('new')}>New service</Button>
          ) : null
        }
      />
      {notice.node}
      <LoadState loading={services.loading} error={services.error} onRetry={services.reload} />
      {editing === 'new' && options.data ? (
        <Card title="New service (starts hidden)">
          <ServiceForm
            options={options.data}
            initial={draftOf()}
            submitLabel="Create"
            withCode
            onCancel={() => setEditing(null)}
            onSubmit={(d) =>
              save(
                null,
                { ...payload(d), code: d.code.trim() },
                `${d.name} created. Add its prices, then make it bookable.`,
              )
            }
          />
        </Card>
      ) : null}
      <div className="grid gap-g3 md:grid-cols-2 xl:grid-cols-3">
        {(services.data ?? []).map((s) => (
          <Card
            key={s.id}
            title={s.name}
            action={<StatusPill status={s.isActive ? 'active' : 'inactive'} />}
          >
            {editing === s.id && options.data ? (
              <ServiceForm
                options={options.data}
                initial={draftOf(s)}
                submitLabel="Save"
                onCancel={() => setEditing(null)}
                onSubmit={(d) => save(s.id, payload(d), `${d.name} saved`)}
              />
            ) : (
              <>
                <span className="text-caption text-textSecondary">
                  {s.description ?? 'No description'}
                </span>
                <span className="text-caption text-textSecondary">Code: {s.code}</span>
                <span className="text-caption text-textSecondary">
                  Skills: {s.requiredSkills.map((k) => k.name).join(', ') || '—'}
                </span>
                <span className="text-caption text-textSecondary">
                  Equipment: {s.needsEquipment?.name ?? 'none'}
                </span>
                <span className="text-caption text-textSecondary">
                  {s.issueQuestions.length} booking question(s)
                </span>
                {canEdit ? (
                  <div className="flex gap-g2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(s.id)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void save(
                          s.id,
                          { isActive: !s.isActive },
                          `${s.name} ${s.isActive ? 'hidden from' : 'shown in'} the app`,
                        )
                      }
                    >
                      {s.isActive ? 'Hide from app' : 'Make bookable'}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
