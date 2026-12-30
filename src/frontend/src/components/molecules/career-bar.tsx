import type { ProfileTag } from '@portfolio/content';

import { useBundle } from '@/app/bundle';
import { formatPeriod, monthIndex } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Props {
  active: ProfileTag | 'all';
  onSelect: (id: string) => void;
}

/** Career to scale: the width of a bar is the length of the role. */
export function CareerBar({ active, onSelect }: Props) {
  const { ui, content, locale } = useBundle();
  const { education } = content.profile;
  const positions = [...content.positions].reverse();
  const first = Number(positions[0]!.start.slice(0, 4));
  const last = Number((positions.at(-1)!.end ?? positions.at(-1)!.start).slice(0, 4)) + 1;
  const [from, to] = [first * 12, last * 12];
  const place = (start: string, end: string) => {
    const left = Math.max(from, monthIndex(start));
    return { left: `${((left - from) / (to - from)) * 100}%`, width: `${((monthIndex(end) + 1 - left) / (to - from)) * 100}%` };
  };
  const years = Array.from({ length: last - first }, (_, i) => first + i);

  return (
    <div role="group" aria-label={ui.experience.career} className="hidden sm:block">
      <div className="relative h-14">
        {positions.map((p) => (
          <button
            key={p.id}
            type="button"
            style={place(p.start, p.end ?? p.start)}
            onClick={() => onSelect(p.id)}
            title={`${p.role}, ${p.company}`}
            aria-label={`${p.company}, ${p.role}, ${formatPeriod(p.start, p.end, locale, ui.present)}`}
            className={cn(
              'absolute inset-y-0 overflow-hidden border-l-2 border-background bg-secondary px-2.5 text-left text-xs leading-tight transition-colors hover:bg-accent focus-visible:z-10',
              // A role of a few months is narrower than a finger-sized target, so it may cover the edge of its neighbour.
              'min-w-6',
              monthIndex(p.end ?? p.start) - monthIndex(p.start) < 8 && 'z-1',
              active !== 'all' && (p.tags.includes(active) ? 'bg-request/25 hover:bg-request/35' : 'opacity-45'),
            )}
          >
            <span className="block truncate font-semibold max-lg:hidden">{p.company}</span>{' '}
            <span className="block truncate text-muted-foreground max-xl:hidden">{p.role}</span>
          </button>
        ))}
      </div>
      <div className="relative mt-1 h-5 text-xs text-muted-foreground">
        {education
          .filter((e) => monthIndex(e.end) > from)
          .map((e) => (
            <span key={e.start} style={place(e.start, e.end)} className="absolute top-0 h-1.5 border-l-2 border-background bg-data/60" title={`${e.degree}, ${e.field}`} />
          ))}
      </div>
      <div className="tabular relative -mt-2 h-5 text-xs text-muted-foreground" aria-hidden="true">
        {years.map((year, i) => (
          <span key={year} style={{ left: `${(i / years.length) * 100}%` }} className={cn('absolute pl-0.5', i % 2 === 1 && 'max-md:hidden')}>
            {year}
          </span>
        ))}
      </div>
    </div>
  );
}
