import { useUi } from '@/app/bundle';
import type { Trace } from '@/lib/sim/simulation';
import { cn } from '@/lib/utils';

export function TraceWaterfall({ trace, nodes }: { trace: Trace | null; nodes: Record<string, { label: string }> }) {
  const ui = useUi();
  if (!trace || trace.spans.length === 0) return <p className="mt-3 min-h-38 text-sm text-muted-foreground">{ui.playground.traceEmpty}</p>;

  const end = Math.max(...trace.spans.map((s) => s.end), trace.start + 1);
  const start = Math.min(...trace.spans.map((s) => s.start));
  const total = Math.max(1, end - start);
  return (
    <div className="mt-3 min-h-38">
      <ol className="space-y-1.5 text-sm">
        {trace.spans.slice(-7).map((s, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,8.5rem)_1fr_4.5rem] items-center gap-3">
            <span className="truncate">{nodes[s.node]?.label ?? s.node}</span>
            <span className="relative h-2.5 rounded-sm bg-muted">
              <span
                className={cn('absolute inset-y-0 rounded-sm', s.failed ? 'bg-failure' : s.background ? 'bg-event' : 'bg-request')}
                style={{ left: `${((s.start - start) / total) * 100}%`, width: `max(3px, ${((s.end - s.start) / total) * 100}%)` }}
              />
            </span>
            <span className="tabular text-right text-muted-foreground">{Math.round(s.end - s.start)} ms</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted-foreground">{ui.playground.traceOf({ trace: trace.id, duration: Math.round(total) })}</p>
    </div>
  );
}
