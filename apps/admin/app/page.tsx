import { JobStatus } from '@garage/shared-types';
import { jobStatusPill, pillColors } from '@garage/ui-tokens';

// Full class names so Tailwind's scanner picks them up.
const swatches = [
  ['950', 'bg-blue-950'],
  ['900', 'bg-blue-900'],
  ['800', 'bg-blue-800'],
  ['700', 'bg-blue-700'],
  ['600', 'bg-blue-600'],
  ['500', 'bg-blue-500'],
  ['400', 'bg-blue-400'],
  ['300', 'bg-blue-300'],
  ['200', 'bg-blue-200'],
  ['100', 'bg-blue-100'],
] as const;

const buttons = [
  { label: 'Primary', className: 'bg-primary text-textOnPrimary hover:bg-primaryPressed' },
  { label: 'Secondary', className: 'border-[1.5px] border-primary bg-bgCard text-primary' },
  { label: 'Ghost', className: 'text-primary hover:bg-bgTint' },
  { label: 'Danger', className: 'bg-danger text-white' },
];

/** Token preview until the real dashboard lands in UI.4. */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-g6 px-g5 py-g9">
      <header className="flex flex-col gap-g2">
        <p className="text-overline uppercase text-textSecondary">Garage admin</p>
        <h1 className="text-display">Design tokens</h1>
        <p className="text-body text-textSecondary">
          Colours, Karla type scale and radii from <code>@garage/ui-tokens</code>. Follows the OS
          light/dark setting.
        </p>
      </header>

      <section className="grid grid-cols-5 gap-g3 sm:grid-cols-10">
        {swatches.map(([k, cls]) => (
          <div key={k} className="flex flex-col gap-g1">
            <div className={`h-12 rounded-md border border-border ${cls}`} />
            <span className="text-caption text-textSecondary">{k}</span>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-g3 rounded-md border border-border bg-bgCard p-g4">
        <h2 className="text-h2">Typography</h2>
        <p className="text-h1">h1 · Screen title</p>
        <p className="text-h3">h3 · Card title</p>
        <p className="text-body">body · Default text for tables and forms.</p>
        <p className="text-caption text-textSecondary">caption · 12 Dec, 10:42</p>
        <p className="text-display tabular-nums">₹1,250</p>
      </section>

      <section className="flex flex-wrap gap-g3">
        {buttons.map((b) => (
          <button key={b.label} className={`h-control rounded-md px-g5 text-button ${b.className}`}>
            {b.label}
          </button>
        ))}
      </section>

      <section className="flex flex-wrap gap-g2">
        {Object.values(JobStatus).map((s) => {
          const pill = jobStatusPill[s];
          const c = pillColors[pill.tone];
          return (
            <span
              key={s}
              className="rounded-full px-g3 py-g1 text-overline uppercase"
              style={{ backgroundColor: c.bg, color: c.fg }}
            >
              {pill.label}
            </span>
          );
        })}
      </section>
    </main>
  );
}
