import type { JobStatus } from '@garage/shared-types';
import { jobStatusPill, pillColors, type PillTone } from '@garage/ui-tokens';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Card({
  children,
  className,
  title,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className={cx('flex flex-col gap-g4 rounded-lg bg-bgCard p-g5 shadow-card', className)}
    >
      {title || action ? (
        <header className="flex items-center justify-between gap-g3">
          {title ? <h2 className="text-h3">{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary:
    'bg-primary text-textOnPrimary shadow-card hover:bg-primaryPressed disabled:bg-primaryDisabled disabled:shadow-none',
  secondary: 'border border-border bg-bgCard text-textPrimary hover:bg-bgTint disabled:opacity-50',
  ghost: 'text-primary hover:bg-bgTint disabled:opacity-50',
  danger: 'bg-danger text-white hover:opacity-90 disabled:opacity-50',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-g2 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        size === 'md' ? 'h-12 px-g6 text-button' : 'h-9 px-g4 text-label',
        variants[variant],
        className,
      )}
    />
  );
}

export function Pill({ tone, label }: { tone: PillTone; label: string }) {
  const c = pillColors[tone];
  return (
    <span
      className="inline-flex w-fit items-center whitespace-nowrap rounded-full px-g3 py-g1 text-overline uppercase"
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      {label}
    </span>
  );
}

export function JobStatusPill({ status }: { status: JobStatus }) {
  const p = jobStatusPill[status];
  return <Pill tone={p.tone} label={p.label} />;
}

/** Generic status → tone for non-job statuses (payments, tickets, KYC…). */
const TONE: Record<string, PillTone> = {
  active: 'completed',
  approved: 'completed',
  captured: 'completed',
  paid: 'completed',
  refunded: 'enRoute',
  resolved: 'completed',
  sent: 'completed',
  cash_confirmed: 'completed',
  pending: 'quotePending',
  submitted: 'searching',
  processing: 'searching',
  requested: 'quotePending',
  open: 'quotePending',
  in_progress: 'searching',
  scheduled: 'searching',
  created: 'searching',
  authorized: 'searching',
  draft: 'neutral',
  rejected: 'cancelled',
  failed: 'cancelled',
  blocked: 'cancelled',
  suspended: 'cancelled',
  closed: 'neutral',
  inactive: 'neutral',
  urgent: 'cancelled',
  high: 'quotePending',
  normal: 'searching',
  low: 'neutral',
};
export function StatusPill({ status }: { status: string }) {
  return <Pill tone={TONE[status] ?? 'neutral'} label={status.replace(/_/g, ' ')} />;
}

export type Tone = 'blue' | 'sun' | 'mint' | 'peach' | 'lilac';
const toneBg: Record<Tone, string> = {
  blue: 'bg-tone-blue',
  sun: 'bg-tone-sun',
  mint: 'bg-tone-mint',
  peach: 'bg-tone-peach',
  lilac: 'bg-tone-lilac',
};

/** KPI tile: pastel tone background (like the app's stat cards) or a white card. */
export function KpiCard({
  label,
  value,
  hint,
  trend,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  trend?: { value: string; good: boolean };
  tone?: Tone;
}) {
  return (
    <div
      className={cx(
        'flex flex-col gap-g1 rounded-lg p-g5',
        tone ? toneBg[tone] : 'bg-bgCard shadow-card',
      )}
    >
      <span className="text-caption text-textSecondary">{label}</span>
      <span className="text-h1 tabular-nums text-textPrimary">{value}</span>
      <span className="flex gap-g2 text-caption">
        {trend ? (
          <span className={trend.good ? 'text-success' : 'text-danger'}>{trend.value}</span>
        ) : null}
        {hint ? <span className="text-textSecondary">{hint}</span> : null}
      </span>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-g4">
      <div className="flex flex-col gap-g1">
        <h1 className="text-display">{title}</h1>
        {description ? <p className="text-body text-textSecondary">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-g2">{actions}</div> : null}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-g1">
      <span className="text-label text-textSecondary">{label}</span>
      {children}
      {hint ? <span className="text-caption text-textSecondary">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'h-control rounded-md border border-border bg-bgCard px-g4 text-body text-textPrimary placeholder:text-textSecondary focus:border-focus focus:bg-focusFill focus:outline-none';

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-g3 border-b border-border py-g2 last:border-0">
      <span className="text-textSecondary">{label}</span>
      <span className="text-bodyStrong tabular-nums">{value}</span>
    </div>
  );
}
