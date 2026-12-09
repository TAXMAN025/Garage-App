'use client';

import { Download } from 'lucide-react';
import type { Column } from './DataTable';
import { Button } from './ui';

const esc = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Downloads the rows currently shown as CSV (columns with a `value` getter). */
export function ExportCsvButton<T>({
  name,
  rows,
  columns,
}: {
  name: string;
  rows: T[];
  columns: Column<T>[];
}) {
  const exportable = columns.filter((c) => c.value);
  const download = () => {
    const lines = [
      exportable.map((c) => esc(c.header)).join(','),
      ...rows.map((r) => exportable.map((c) => esc(c.value!(r))).join(',')),
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Button variant="secondary" size="sm" onClick={download}>
      <Download size={16} /> Export CSV
    </Button>
  );
}
