import { PlusIcon } from 'lucide-react';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Position, ProfileTag } from '@portfolio/content';

import { useBundle } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { TechList } from '@/components/atoms/tech-list';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { CareerBar } from '@/components/molecules/career-bar';
import { useReducedMotion } from '@/hooks/use-media';
import { formatPeriod } from '@/lib/format';
import { cn } from '@/lib/utils';

const tags = ['backend', 'cloud', 'devops', 'architecture', 'fullstack'] as const;

export function Experience() {
  const { ui, content } = useBundle();
  const [tag, setTag] = useState<ProfileTag | 'all'>('all');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set([content.positions[0]!.id]));
  const shown = content.positions.filter((p) => tag === 'all' || p.tags.includes(tag));

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const reveal = (id: string) => {
    setTag('all');
    setOpen((current) => new Set(current).add(id));
    requestAnimationFrame(() => document.getElementById(`role-${id}`)?.scrollIntoView({ block: 'start' }));
  };

  // Links such as #role-link-group from other sections open the role they point to.
  useEffect(() => {
    const follow = () => {
      const id = window.location.hash.replace('#role-', '');
      if (content.positions.some((p) => p.id === id)) reveal(id);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [content]);

  return (
    <Section id="experience" title={ui.experience.title} intro={ui.experience.intro} className="border-t">
      <CareerBar onSelect={reveal} active={tag} />
      <div className="mt-10 mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <span id="experience-filter" className="text-sm text-muted-foreground">
          {ui.experience.filter}
        </span>
        <ToggleGroup
          aria-labelledby="experience-filter"
          variant="outline"
          className="flex-wrap"
          value={[tag]}
          onValueChange={(value: string[]) => setTag((value[0] as ProfileTag | undefined) ?? 'all')}
        >
          <ToggleGroupItem value="all" className="h-9 px-3">
            {ui.experience.all}
          </ToggleGroupItem>
          {tags.map((t) => (
            <ToggleGroupItem key={t} value={t} className="h-9 px-3">
              {ui.experience.tags[t]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {ui.experience.count(shown.length)}
        </span>
      </div>
      <LazyMotion features={domAnimation} strict>
        <ol className="border-b">
          {shown.map((p) => (
            <Role key={p.id} position={p} open={open.has(p.id)} onToggle={() => toggle(p.id)} />
          ))}
        </ol>
      </LazyMotion>
    </Section>
  );
}

function Role({ position: p, open, onToggle }: { position: Position; open: boolean; onToggle: () => void }) {
  const { ui, locale } = useBundle();
  const reduced = useReducedMotion();
  const t = ui.experience;
  const lists = [
    [t.achievements, p.achievements],
    [t.architecture, p.architecture],
    [t.responsibilities, p.responsibilities],
    [t.leadership, p.leadership],
    [t.challenges, p.challenges],
  ] as const;

  return (
    <li id={`role-${p.id}`} className="scroll-mt-20 border-t">
      <article className="grid gap-x-12 gap-y-1 py-7 md:grid-cols-[11rem_minmax(0,1fr)]">
        <p className="tabular pt-1 text-sm text-muted-foreground">{formatPeriod(p.start, p.end, locale, ui.present)}</p>
        <div>
          <h3 className="text-[1.35rem]">
            <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`details-${p.id}`} className="group flex w-full items-start gap-4 text-left">
              <span className="flex-1">
                {p.role}
                <span className="text-muted-foreground">, {p.company}</span>
              </span>
              <PlusIcon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform group-hover:text-foreground', open && 'rotate-45')} />
            </button>
          </h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {[p.domain, p.client && `${t.client}: ${p.client}`, p.contract && t.contract, p.location].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-3 max-w-3xl">{p.summary}</p>

          <AnimatePresence initial={false}>
            {open && (
              <m.div
                id={`details-${p.id}`}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.28, ease: [0.2, 0, 0, 1] }}
                className="overflow-hidden"
              >
                <div className="grid max-w-4xl gap-x-10 gap-y-7 pt-6 lg:grid-cols-2">
                  {lists.map(
                    ([title, items]) =>
                      items.length > 0 && (
                        <div key={title}>
                          <h4>{title}</h4>
                          <ul className="mt-2 space-y-2 text-[0.96875rem] text-muted-foreground">
                            {items.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ),
                  )}
                  {p.engagements.length > 0 && (
                    <div className="lg:col-span-2">
                      <h4>{t.engagements}</h4>
                      <dl className="mt-2 grid gap-x-10 gap-y-4 text-[0.96875rem] lg:grid-cols-2">
                        {p.engagements.map((e) => (
                          <div key={e.name}>
                            <dt className="font-medium">{e.name}</dt>
                            <dd className="text-muted-foreground">{e.text}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                  <div className="lg:col-span-2">
                    <h4>{t.technologies}</h4>
                    <TechList ids={p.technologies} className="mt-2" />
                  </div>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </article>
    </li>
  );
}
