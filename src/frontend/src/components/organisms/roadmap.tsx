import { ArrowRightIcon } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router';
import type { Stage } from '@portfolio/content';

import { useBundle, useHref } from '@/app/bundle';
import { Leaf } from '@/components/atoms/leaf';
import { Section } from '@/components/atoms/section';
import { CareerTree } from '@/components/molecules/career-tree';
import { useTreeGrowth } from '@/hooks/use-tree-growth';
import { formatPeriod } from '@/lib/format';
import { VIEW } from '@/lib/tree/tree';
import { cn } from '@/lib/utils';

/** Where the name of a stage stands in the drawing, and the time at which its part of the tree is there. */
const marks: Record<string, [x: number, y: number, from: number]> = {
  education: [318, 948, 0.5],
  'first-job': [790, 893, 1.5],
  factories: [170, 640, 2.5],
  'intive-growth': [842, 600, 3.5],
  'intive-senior': [128, 330, 4.5],
  migration: [250, 118, 5.5],
  clusters: [775, 118, 6.5],
  today: [500, 18, 7.5],
};

export function Roadmap() {
  const { ui, content } = useBundle();
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const active = useTreeGrowth(frame, list);
  const t = ui.roadmap;

  return (
    <Section id="roadmap" title={t.title} intro={t.intro} className="border-t pb-0 sm:pb-0">
      <div className="lg:grid lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-x-10 xl:gap-x-16">
        <div className="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-6 max-lg:overflow-clip max-lg:border-b max-lg:bg-background max-lg:py-3 lg:order-2">
          <div className="flex justify-center lg:sticky lg:top-20 lg:h-[calc(100svh-6rem)] lg:items-center">
            <div
              ref={frame}
              className="relative h-[38svh] max-w-full lg:h-auto lg:max-h-full lg:w-[min(100%,calc((100svh-7rem)*0.911))]"
              style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}
            >
              <div role="img" aria-label={t.treeLabel} className="size-full">
                <CareerTree />
              </div>
              <nav aria-label={t.stages} className="max-lg:hidden">
                {content.roadmap.map((stage, i) => {
                  const [x, y, from] = marks[stage.id]!;
                  return (
                    <a
                      key={stage.id}
                      href={`#stage-${stage.id}`}
                      data-at={`${x} ${y} ${from}`}
                      aria-current={i === active ? 'step' : undefined}
                      style={{ left: `${((x - VIEW.x) / VIEW.width) * 100}%`, top: `${((y - VIEW.y) / VIEW.height) * 100}%` }}
                      className={cn(
                        'absolute -translate-1/2 rounded-md border bg-background/90 px-2 py-1 text-xs font-medium whitespace-nowrap transition-[opacity,visibility,color,background-color] duration-300 hover:border-brand data-hidden:invisible data-hidden:opacity-0',
                        i === active && 'border-brand bg-brand text-primary-foreground',
                      )}
                    >
                      <StageName stage={stage} />
                    </a>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>

        <ol ref={list} className="lg:order-1 lg:[&>li:last-child]:min-h-[calc(100svh-5rem)]">
          {content.roadmap.map((stage) => (
            <StageText key={stage.id} stage={stage} />
          ))}
        </ol>
      </div>
    </Section>
  );
}

function StageName({ stage }: { stage: Stage }) {
  const { ui, content } = useBundle();
  const role = content.positions.find((p) => p.id === stage.positions[0]);
  return (
    <>
      {role?.company ?? (stage.period ? ui.roadmap.university : ui.roadmap.today)}
      {stage.period && <span className="tabular font-normal opacity-80"> {[stage.period.start, stage.period.end].map((d) => d?.slice(0, 4)).filter(Boolean).join('–')}</span>}
    </>
  );
}

function StageText({ stage }: { stage: Stage }) {
  const { ui, content, locale } = useBundle();
  const href = useHref();
  const t = ui.roadmap;
  const roles = content.positions.filter((p) => stage.positions.includes(p.id)).reverse();
  const label = (id: string) => content.technologies.items.find((x) => x.id === id)?.label ?? id;
  const [to, details] =
    roles.length > 0
      ? [`/experience#role-${roles.at(-1)!.id}`, roles.length > 1 ? t.detailsMany : t.details]
      : stage.period
        ? ['/experience#education', t.studies]
        : ['#practice', ui.practice.ai];

  return (
    <li id={`stage-${stage.id}`} className="flex scroll-mt-[calc(38svh+6rem)] flex-col justify-center py-12 lg:min-h-[74svh] lg:scroll-mt-16 lg:py-14">
      <p className="tabular text-sm font-medium text-brand">{stage.period ? formatPeriod(stage.period.start, stage.period.end, locale, ui.present) : t.today}</p>
      <h3 className="mt-2 text-[clamp(1.5rem,1.3rem+0.8vw,2rem)]">{stage.title}</h3>
      {roles.length > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {roles.map((p, i) => (
            <span key={p.id}>
              {i > 0 && <ArrowRightIcon className="mx-1.5 inline size-3.5" aria-hidden="true" />}
              {p.role},{' '}
            </span>
          ))}
          {roles[0]!.company}
        </p>
      )}
      <p className="mt-4">{stage.text}</p>
      <div className="mt-5 rounded-xl bg-brand/8 p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">{t.value}</p>
        <p className="mt-1 text-lg font-semibold tracking-tight">{stage.value.title}</p>
        <p className="mt-1">{stage.value.text}</p>
      </div>
      <h4 className="sr-only">{t.learned}</h4>
      <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        {[...stage.technologies.map(label), ...stage.skills].map((name) => (
          <li key={name} className="flex items-center gap-1.5">
            <Leaf />
            {name}
          </li>
        ))}
      </ul>
      <p className="mt-5">
        <Link to={to.startsWith('#') ? to : href(to)} className="link inline-flex items-center gap-1.5 text-sm font-medium">
          {details}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
          <span className="sr-only">: {stage.title}</span>
        </Link>
      </p>
    </li>
  );
}
