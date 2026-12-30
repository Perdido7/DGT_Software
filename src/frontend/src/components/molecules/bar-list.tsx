import type { KeyCount } from '@/lib/admin';
import { formatCount } from '@/lib/format';

interface Props {
  title: string;
  rows: KeyCount[];
  empty: string;
  label?: (key: string) => string;
  note?: string;
}

export function BarList({ title, rows, empty, label = (key) => key, note }: Props) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="min-w-0">
      <h3 className="text-base">{title}</h3>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-1 text-sm">
          {rows.map((row) => (
            <li key={row.key} className="relative flex justify-between gap-4 px-2.5 py-1.5">
              <span className="absolute inset-y-0 left-0 rounded-sm bg-accent" style={{ width: `${(row.count / max) * 100}%` }} aria-hidden="true" />
              <span className="relative truncate">{label(row.key)}</span>
              <span className="tabular relative font-medium">{formatCount(row.count)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
