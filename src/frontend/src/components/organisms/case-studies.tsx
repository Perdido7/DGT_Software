import { ArrowRightIcon } from 'lucide-react';
import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { IsoBoard } from '@/components/molecules/iso-board';
import { cn } from '@/lib/utils';

export function CaseStudies() {
  const { ui, content } = useBundle();
  const href = useHref();
  return (
    <Section id="work" title={ui.work.title} intro={ui.work.intro} className="border-t">
      <ul className="grid gap-x-8 gap-y-14 md:grid-cols-2">
        {content.projects.map((p) => {
          const wide = p.kind === 'personal';
          return (
            <li key={p.id} className={cn('group relative', wide && 'items-center gap-x-12 md:col-span-2 md:grid md:grid-cols-[1.25fr_1fr]')}>
              <div className={cn('grid [container-type:size] place-items-center overflow-hidden rounded-xl bg-plane', wide ? 'h-80 sm:h-96' : 'h-72 sm:h-80')}>
                <IsoBoard
                  className="w-[min(100%-1rem,calc((100cqh-1rem)*var(--aspect)))] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                  title={p.diagram.caption}
                  nodes={p.diagram.nodes}
                  edges={p.diagram.edges.map(({ from, to, kind }) => ({ from, to, kind }))}
                />
              </div>
              <div className="mt-5">
                <h3 className="text-2xl">
                  <Link to={href(`/work/${p.id}`)} className="after:absolute after:inset-0">
                    {p.title}
                  </Link>
                </h3>
                <p className="mt-2.5 max-w-prose text-muted-foreground">{p.teaser}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium" aria-hidden="true">
                  {ui.work.read}
                  <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" />
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
