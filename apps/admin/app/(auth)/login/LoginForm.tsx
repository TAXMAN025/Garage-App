'use client';

import type { AdminRole } from '@garage/shared-types';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Field, inputClass } from '@/components/ui';
import { admins } from '@/lib/mocks/data';
import { ROLE_LABEL } from '@/lib/roles';
import { writeSession } from '@/lib/session';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('founder@garage.app');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const signIn = (asEmail: string) => {
    const admin = admins.find((a) => a.email === asEmail && a.active);
    if (!admin) return setError('No active admin with that email');
    writeSession({ name: admin.name, email: admin.email, role: admin.role });
    router.replace('/');
  };

  return (
    <form
      className="flex flex-col gap-g4"
      onSubmit={(e) => {
        e.preventDefault();
        if (password.length < 6) return setError('Password must be at least 6 characters');
        signIn(email.trim().toLowerCase());
      }}
    >
      <Field label="Email">
        <input
          className={inputClass}
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </Field>
      <Field label="Password" hint="Mock: any 6+ characters">
        <input
          className={inputClass}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>
      {error ? <p className="text-caption text-danger">{error}</p> : null}
      <Button type="submit">Log in</Button>
      {process.env.NODE_ENV !== 'production' ? (
        <div className="flex flex-col gap-g2 border-t border-border pt-g4">
          <span className="text-overline uppercase text-textSecondary">Dev · sign in as</span>
          <div className="flex flex-wrap gap-g2">
            {(['super_admin', 'ops', 'support', 'finance'] as AdminRole[]).map((role) => {
              const a = admins.find((x) => x.role === role && x.active);
              return a ? (
                <Button
                  key={role}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => signIn(a.email)}
                >
                  {ROLE_LABEL[role]}
                </Button>
              ) : null;
            })}
          </div>
        </div>
      ) : null}
    </form>
  );
}
