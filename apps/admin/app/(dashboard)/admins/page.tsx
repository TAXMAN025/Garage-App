'use client';

import type { AdminRole } from '@garage/shared-types';
import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { ago } from '@/lib/format';
import { admins as initial } from '@/lib/mocks/data';
import type { AdminUser } from '@/lib/mocks/types';
import { MODULES, ROLE_LABEL, ROLE_MODULES } from '@/lib/roles';

const ROLES = Object.keys(ROLE_LABEL) as AdminRole[];

export default function AdminsPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const [invite, setInvite] = useState({ name: '', email: '', role: 'support' as AdminRole });

  const columns: Column<AdminUser>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (a) => <span className="font-semibold">{a.name}</span>,
      value: (a) => a.name,
    },
    { key: 'email', header: 'Email', render: (a) => a.email, value: (a) => a.email },
    { key: 'role', header: 'Role', render: (a) => ROLE_LABEL[a.role], value: (a) => a.role },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusPill status={a.active ? 'active' : 'inactive'} />,
      value: (a) => (a.active ? 1 : 0),
    },
    {
      key: 'last',
      header: 'Last login',
      render: (a) => (a.lastLogin ? ago(a.lastLogin) : 'never'),
      value: (a) => a.lastLogin ?? '',
    },
    {
      key: 'toggle',
      header: '',
      render: (a) =>
        a.role === 'super_admin' ? null : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setRows(rows.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x)));
              notice.show(`${a.name} ${a.active ? 'deactivated' : 'reactivated'}`, 'info');
            }}
          >
            {a.active ? 'Deactivate' : 'Reactivate'}
          </Button>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Admins & roles"
        description="Staff accounts are separate from app users."
      />
      {notice.node}
      <Card title="Invite admin">
        <div className="flex flex-wrap items-end gap-g3">
          <Field label="Name">
            <input
              className={inputClass}
              value={invite.name}
              onChange={(e) => setInvite({ ...invite, name: e.target.value })}
            />
          </Field>
          <Field label="Email">
            <input
              className={inputClass}
              type="email"
              value={invite.email}
              onChange={(e) => setInvite({ ...invite, email: e.target.value })}
            />
          </Field>
          <Field label="Role">
            <select
              className={inputClass}
              value={invite.role}
              onChange={(e) => setInvite({ ...invite, role: e.target.value as AdminRole })}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Button
            onClick={() => {
              if (!invite.name.trim() || !/^\S+@\S+\.\S+$/.test(invite.email))
                return notice.show('Enter a name and a valid email', 'danger');
              setRows([
                ...rows,
                {
                  id: `adm-${rows.length + 1}`,
                  name: invite.name.trim(),
                  email: invite.email.trim().toLowerCase(),
                  role: invite.role,
                  active: true,
                  lastLogin: null,
                },
              ]);
              setInvite({ name: '', email: '', role: 'support' });
              notice.show('Invite sent. They set a password from the email link.');
            }}
          >
            Send invite
          </Button>
        </div>
      </Card>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(a) => a.id}
        search={(a) => `${a.name} ${a.email}`}
      />
      <Card title="Role permissions">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-label text-textSecondary">
              <tr>
                <th className="py-g2 pr-g4">Module</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-g3 py-g2 text-center">
                    {ROLE_LABEL[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m.key} className="border-t border-border">
                  <td className="py-g2 pr-g4">{m.label}</td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-g3 py-g2 text-center">
                      {ROLE_MODULES[r].includes(m.key) ? (
                        <span className="text-success">✓</span>
                      ) : (
                        <span className="text-textSecondary">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
