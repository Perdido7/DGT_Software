import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { Interval, TimelinePoint } from '@/lib/admin';
import { formatCount, formatDay, formatMonth } from '@/lib/format';

export type Metric = 'visits' | 'pageViews' | 'interactions';

const axis = { tick: { fill: 'var(--muted-foreground)', fontSize: 12 }, tickLine: false, axisLine: false } as const;

export function TrafficChart({ points, metric, label, interval }: { points: TimelinePoint[]; metric: Metric; label: string; interval: Interval }) {
  const name = (date: string) => (interval === 'month' ? formatMonth(date, 'en') : interval === 'week' ? `Week of ${formatDay(date)}` : formatDay(date));
  return (
    <figure>
      <div className="h-72" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart accessibilityLayer={false} data={points} margin={{ top: 12, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="date" tickFormatter={(d: string) => (interval === 'month' ? formatMonth(d, 'en') : formatDay(d))} minTickGap={36} tickMargin={10} {...axis} />
            <YAxis allowDecimals={false} width={36} {...axis} />
            <Tooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as TimelinePoint | undefined;
                if (!active || !point) return null;
                return (
                  <div className="rounded-md border bg-popover px-3 py-2 text-sm">
                    <p className="text-muted-foreground">{name(point.date)}</p>
                    <p className="tabular font-medium">
                      {formatCount(point[metric])} {label.toLowerCase()}
                    </p>
                  </div>
                );
              }}
            />
            <Area type="linear" dataKey={metric} stroke="var(--request)" strokeWidth={2} fill="var(--request)" fillOpacity={0.12} dot={points.length === 1} activeDot={{ r: 4, fill: 'var(--request)', stroke: 'var(--background)', strokeWidth: 2 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{label} over time</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{name(p.date)}</th>
              <td>{p[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
