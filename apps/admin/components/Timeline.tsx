import type { ReactNode } from 'react';

export function Timeline({
  items,
}: {
  items: { key: string; title: ReactNode; meta: ReactNode; current?: boolean }[];
}) {
  return (
    <ol className="flex flex-col">
      {items.map((it, i) => (
        <li key={it.key} className="flex gap-g3">
          <div className="flex w-3 flex-col items-center">
            <span
              className={`mt-1 size-3 rounded-full ${it.current ? 'bg-primary' : 'bg-border'}`}
            />
            {i < items.length - 1 ? <span className="w-0.5 flex-1 bg-border" /> : null}
          </div>
          <div className="flex flex-col pb-g4">
            <span className="text-bodyStrong">{it.title}</span>
            <span className="text-caption text-textSecondary">{it.meta}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
