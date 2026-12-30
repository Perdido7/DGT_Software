import { ArrowRightIcon } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { buttonVariants } from '@/components/atoms/button';
import { Section } from '@/components/atoms/section';
import { IsoBoard } from '@/components/molecules/iso-board';
import { analytics } from '@/lib/analytics';
import { ecosystemBoard, type EcosystemNode } from '@/lib/sim/ecosystem';

/** Two systems in full, the others as a list. */
const SELECTED = 2;

export function CaseStudies() {
  const { ui, content } = useBundle();
  const href = useHref();
  const [selected, others] = [content.projects.slice(0, SELECTED), content.projects.slice(SELECTED)];
  return (
    <Section id="work" title={ui.work.title} intro={ui.work.intro} className="border-t">
      <ul className="grid gap-x-8 gap-y-14 md:grid-cols-2">
        {selected.map((p) => (
          <li key={p.id} className="group relative">
            <div className="grid h-72 [container-type:size] place-items-center overflow-hidden rounded-xl bg-plane sm:h-80">
              <IsoBoard
                className="w-[min(100%-1rem,calc((100cqh-1rem)*var(--aspect)))] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                title={p.diagram.caption}
                nodes={p.diagram.nodes}
                edges={p.diagram.edges.map(({ from, to, kind }) => ({ from, to, kind }))}
              />
            </div>
            <h3 className="mt-5 text-2xl">
              <Link to={href(`/work/${p.id}`)} className="after:absolute after:inset-0">
                {p.title}
              </Link>
            </h3>
            <p className="mt-2.5 max-w-prose text-muted-foreground">{p.teaser}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium" aria-hidden="true">
              {ui.work.read}
              <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-1" />
            </p>
          </li>
        ))}
      </ul>

      <Results />

      <h3 className="mt-16 text-xl">{ui.work.more}</h3>
      <ul className="mt-4 border-b">
        {others.map((p) => (
          <li key={p.id} className="group relative grid items-baseline gap-x-10 gap-y-1 border-t py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
            <h4 className="text-lg leading-snug tracking-tight">
              <Link to={href(`/work/${p.id}`)} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
                {p.title}
              </Link>
            </h4>
            <p className="text-muted-foreground">{p.teaser}</p>
            <ArrowRightIcon className="size-5 self-center text-muted-foreground transition-transform group-hover:translate-x-1 max-md:hidden" aria-hidden="true" />
          </li>
        ))}
      </ul>

      <LabTeaser />
    </Section>
  );
}

function Results() {
  const { ui, content } = useBundle();
  const href = useHref();
  const companies = new Map(content.positions.map((p) => [p.id, p.company]));
  return (
    <>
      <h3 className="mt-16 text-xl">{ui.work.results}</h3>
      <ul className="mt-5 grid gap-x-8 gap-y-8 border-t pt-6 sm:grid-cols-2 lg:grid-cols-4">
        {content.profile.achievements.map((a) => (
          <li key={a.id}>
            <h4 className="text-lg leading-snug tracking-tight">{a.title}</h4>
            <p className="mt-2 text-[0.96875rem] text-muted-foreground">{a.text}</p>
            <p className="mt-2 text-sm">
              {a.positions.map((id) => (
                <Link key={id} to={href(`/experience#role-${id}`)} className="link">
                  {companies.get(id)}
                </Link>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

function LabTeaser() {
  const { ui, content } = useBundle();
  const href = useHref();
  const { lab } = ui.work;
  const { repository } = content.profile.contact;
  const nodes = useMemo(() => ecosystemBoard.nodes.map((n) => ({ ...n, label: ui.model.nodes[n.id as EcosystemNode] })), [ui]);
  return (
    <div className="mt-16 grid items-center gap-x-12 gap-y-8 overflow-hidden rounded-xl bg-plane p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <h3 className="text-2xl">{lab.title}</h3>
        <p className="mt-3 max-w-prose text-muted-foreground">{lab.text}</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link to={href('/lab')} className={buttonVariants({ size: 'lg' })}>
            {lab.open}
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
          {repository && (
            <a href={repository} rel="noopener" className={buttonVariants({ variant: 'outline', size: 'lg' })} onClick={() => analytics.track('link_click', 'repository')}>
              {lab.source}
            </a>
          )}
        </div>
      </div>
      <IsoBoard className="max-sm:hidden" title={ui.model.boardLabel} nodes={nodes} edges={ecosystemBoard.edges} />
    </div>
  );
}
