import { lazy, Suspense, useMemo, useState } from 'react';
import type { Evidence } from '@portfolio/content';

import { useBundle } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { TechnologyPanel } from '@/components/molecules/technology-panel';
import { supportsWebGL, useHydrated, useMedia, useReducedMotion, useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { evidenceColor, neighbours } from '@/lib/tech-graph';
import { cn } from '@/lib/utils';

const TechnologyScene = lazy(() => import('./technology-scene'));

export function TechnologyMap() {
  const { ui, content } = useBundle();
  const { items, domains, relations } = content.technologies;
  const t = ui.technology;
  const [selected, setSelected] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [choice, setChoice] = useState<'3d' | 'list' | null>(null);
  const [ref, near] = useVisible<HTMLDivElement>('300px 0px');

  const hydrated = useHydrated();
  const wide = useMedia('(min-width: 48rem)');
  const reduced = useReducedMotion();
  const can3d = hydrated && supportsWebGL();
  const view = can3d ? (choice ?? (wide && !reduced ? '3d' : 'list')) : 'list';

  const links = useMemo(() => neighbours(relations), [relations]);
  const visible = useMemo(() => new Set(items.filter((i) => evidence.length === 0 || evidence.includes(i.evidence)).map((i) => i.id)), [items, evidence]);
  const active = items.find((i) => i.id === selected);
  const select = (id: string | null) => {
    setSelected(id === selected ? null : id);
    analytics.once('graph_interaction');
  };

  return (
    <Section id="technology" title={t.title} intro={t.intro} className="border-t">
      <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span id="evidence-label" className="text-sm text-muted-foreground">
            {t.filter}
          </span>
          <ToggleGroup multiple aria-labelledby="evidence-label" variant="outline" className="flex-wrap" value={evidence} onValueChange={(v: string[]) => setEvidence(v as Evidence[])}>
            {(Object.keys(evidenceColor) as Evidence[]).map((level) => (
              <ToggleGroupItem key={level} value={level} className="h-9 gap-2 px-3" title={t.evidenceHint[level]}>
                <span className={cn('size-2 rounded-full', evidenceColor[level])} aria-hidden="true" />
                {t.evidence[level]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {can3d && (
          <ToggleGroup aria-label={t.view} variant="outline" className="sm:ml-auto" value={[view]} onValueChange={(v: string[]) => v[0] && setChoice(v[0] as '3d' | 'list')}>
            <ToggleGroupItem value="3d" className="h-9 px-3">
              {t.view3d}
            </ToggleGroupItem>
            <ToggleGroupItem value="list" className="h-9 px-3">
              {t.viewList}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      <div ref={ref} className={cn('relative grid gap-x-10 gap-y-6', view === 'list' && 'lg:grid-cols-[minmax(0,1fr)_20rem]')}>
        {view === '3d' ? (
          <div className="relative h-[34rem] overflow-hidden rounded-xl bg-plane lg:h-[42rem]">
            {near && (
              <Suspense fallback={<p className="grid h-full place-items-center text-muted-foreground">{t.loading}</p>}>
                <TechnologyScene items={items} domains={domains} relations={relations} visible={visible} links={links} selected={selected} onSelect={select} />
              </Suspense>
            )}
          </div>
        ) : (
          <div className="gap-x-10 sm:columns-2 xl:columns-3">
            {domains.map((d) => (
              <div key={d.id} className="mb-6 break-inside-avoid sm:mb-8">
                <h3 className="mb-1.5 text-base">{d.title}</h3>
                <ul className="flex flex-wrap gap-1.5 max-sm:mt-2.5 sm:block">
                  {items
                    .filter((i) => i.domain === d.id)
                    .map((i) => {
                      const related = selected && (i.id === selected || links.get(selected)?.has(i.id));
                      return (
                        <li key={i.id}>
                          <button
                            type="button"
                            aria-pressed={i.id === selected}
                            onClick={() => select(i.id)}
                            className={cn(
                              'flex items-center gap-2.5 rounded-md px-2 py-1 text-left max-sm:border max-sm:text-sm sm:-mx-2 sm:w-full transition-[opacity,background-color] hover:bg-muted',
                              i.id === selected && 'bg-accent font-medium',
                              (!visible.has(i.id) || (selected && !related)) && 'opacity-45',
                            )}
                          >
                            <span className={cn('size-2 shrink-0 rounded-full', evidenceColor[i.evidence])} aria-hidden="true" />
                            {i.label}
                            <span className="sr-only">, {t.evidence[i.evidence]}</span>
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <TechnologyPanel floating={view === '3d'} technology={active} related={active ? [...(links.get(active.id) ?? [])] : []} onSelect={select} />
      </div>
    </Section>
  );
}
