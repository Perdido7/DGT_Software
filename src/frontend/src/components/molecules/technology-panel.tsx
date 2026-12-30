import { Link } from 'react-router';
import type { Technology } from '@portfolio/content';

import { useBundle, useHref } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { formatPeriod } from '@/lib/format';
import { evidenceColor } from '@/lib/tech-graph';
import { cn } from '@/lib/utils';

interface Props {
  /** Lies over the corner of the 3D board on wide screens. */
  floating: boolean;
  technology: Technology | undefined;
  related: string[];
  onSelect: (id: string | null) => void;
}

export function TechnologyPanel({ floating, technology, related, onSelect }: Props) {
  const { ui, content, locale } = useBundle();
  const href = useHref();
  const t = ui.technology;
  if (!technology) return <p className={cn('self-start text-muted-foreground', floating ? 'lg:pointer-events-none lg:absolute lg:top-5 lg:right-6 lg:max-w-64 lg:text-right' : 'lg:sticky lg:top-24')}>{t.empty}</p>;

  const roles = content.positions.filter((p) => technology.positions.includes(p.id));
  const projects = content.projects.filter((p) => technology.projects.includes(p.id));
  return (
    <aside
      aria-live="polite"
      className={cn(
        'self-start max-lg:sticky max-lg:bottom-3 max-lg:max-h-[55svh] max-lg:overflow-y-auto max-lg:rounded-lg max-lg:border max-lg:bg-background max-lg:p-5',
        floating ? 'lg:absolute lg:top-3 lg:right-3 lg:max-h-[calc(100%-1.5rem)] lg:w-80 lg:overflow-y-auto lg:rounded-lg lg:border lg:bg-background lg:p-5' : 'lg:sticky lg:top-24',
      )}
    >
      <h3 className="text-2xl">{technology.label}</h3>
      <p className="mt-2 flex items-center gap-2 text-sm">
        <span className={cn('size-2 rounded-full', evidenceColor[technology.evidence])} aria-hidden="true" />
        {t.evidence[technology.evidence]}
      </p>
      <p className="mt-3">{technology.note}</p>
      {roles.length > 0 && (
        <>
          <h4 className="mt-6 text-sm">{t.roles}</h4>
          <ul className="mt-1.5 space-y-1 text-sm">
            {roles.map((p) => (
              <li key={p.id}>
                <Link to={href(`/experience#role-${p.id}`)} className="link">
                  {p.company}
                </Link>
                <span className="text-muted-foreground">, {formatPeriod(p.start, p.end, locale, ui.present)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {projects.length > 0 && (
        <>
          <h4 className="mt-5 text-sm">{t.projects}</h4>
          <ul className="mt-1.5 space-y-1 text-sm">
            {projects.map((p) => (
              <li key={p.id}>
                <Link to={href(`/work/${p.id}`)} className="link">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {related.length > 0 && (
        <>
          <h4 className="mt-5 text-sm">{t.related}</h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {related.map((id) => (
              <Button key={id} variant="outline" onClick={() => onSelect(id)}>
                {content.technologies.items.find((i) => i.id === id)?.label}
              </Button>
            ))}
          </div>
        </>
      )}
      <Button variant="ghost" className="mt-5 -ml-2.5" onClick={() => onSelect(null)}>
        {t.close}
      </Button>
    </aside>
  );
}
