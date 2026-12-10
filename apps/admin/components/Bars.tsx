/** Minimal bar chart (no chart lib needed for the mock panel). */
export function Bars({
  data,
  format,
  height = 120,
}: {
  data: { label: string; value: number }[];
  format?: (v: number) => string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div
      className="flex items-end gap-g1"
      style={{ height: height + 24 }}
      role="img"
      aria-label="Bar chart"
    >
      {data.map((d) => (
        <div key={d.label} className="group flex flex-1 flex-col items-center gap-g1">
          <span className="text-caption tabular-nums text-textSecondary opacity-0 group-hover:opacity-100">
            {format ? format(d.value) : d.value}
          </span>
          <div
            className="w-full rounded-full bg-primary"
            style={{ height: Math.max(3, (d.value / max) * height) }}
            title={`${d.label}: ${format ? format(d.value) : d.value}`}
          />
          <span className="text-[11px] text-textSecondary">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
