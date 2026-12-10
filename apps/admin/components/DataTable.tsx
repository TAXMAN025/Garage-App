'use client';

import Link from 'next/link';
import { type ReactNode, useMemo, useState } from 'react';
import { ExportCsvButton } from './ExportCsvButton';
import { inputClass } from './ui';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Value for sorting and CSV export. */
  value?: (row: T) => string | number;
  align?: 'right';
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  search?: (row: T) => string;
  filters?: { label: string; options: string[]; value: (row: T) => string }[];
  href?: (row: T) => string;
  exportName?: string;
  empty?: string;
}

/** Client-side table: search, filter chips, sort, optional row links and CSV export. */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  search,
  filters = [],
  href,
  exportName,
  empty = 'Nothing here yet',
}: Props<T>) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const shown = useMemo(() => {
    let list = rows;
    if (q && search) list = list.filter((r) => search(r).toLowerCase().includes(q.toLowerCase()));
    for (const f of filters) {
      const v = active[f.label];
      if (v) list = list.filter((r) => f.value(r) === v);
    }
    const col = sort && columns.find((c) => c.key === sort.key);
    if (col?.value && sort) {
      const get = col.value;
      list = [...list].sort((a, b) =>
        get(a) > get(b) ? sort.dir : get(a) < get(b) ? -sort.dir : 0,
      );
    }
    return list;
  }, [rows, q, search, filters, active, sort, columns]);

  return (
    <div className="flex flex-col gap-g3">
      <div className="flex flex-wrap items-center gap-g2">
        {search ? (
          <input
            aria-label="Search"
            placeholder="Search…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={`${inputClass} h-10 w-64`}
          />
        ) : null}
        {filters.map((f) => (
          <select
            key={f.label}
            aria-label={f.label}
            value={active[f.label] ?? ''}
            onChange={(e) => setActive({ ...active, [f.label]: e.target.value })}
            className={`${inputClass} h-10`}
          >
            <option value="">{f.label}: all</option>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        ))}
        <span className="ml-auto text-caption text-textSecondary">
          {shown.length} of {rows.length}
        </span>
        {exportName ? <ExportCsvButton name={exportName} rows={shown} columns={columns} /> : null}
      </div>
      <div className="overflow-x-auto rounded-lg bg-bgCard shadow-card">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`whitespace-nowrap px-g4 py-g3 text-label text-textSecondary ${c.align === 'right' ? 'text-right' : ''}`}
                >
                  {c.value ? (
                    <button
                      className="inline-flex items-center gap-g1 hover:text-textPrimary"
                      onClick={() =>
                        setSort(
                          sort?.key === c.key
                            ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 }
                            : { key: c.key, dir: 1 },
                        )
                      }
                    >
                      {c.header}
                      {sort?.key === c.key ? (sort.dir === 1 ? '↑' : '↓') : ''}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-g4 py-g7 text-center text-textSecondary">
                  {empty}
                </td>
              </tr>
            ) : (
              shown.map((row) => {
                const link = href?.(row);
                return (
                  <tr
                    key={rowKey(row)}
                    className="border-t border-border transition-colors hover:bg-bgTint"
                  >
                    {columns.map((c, i) => (
                      <td
                        key={c.key}
                        className={`px-g4 py-g3 align-middle ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}
                      >
                        {link && i === 0 ? (
                          <Link href={link} className="font-semibold text-primary hover:underline">
                            {c.render(row)}
                          </Link>
                        ) : (
                          c.render(row)
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
