import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { TechList } from '@/components/atoms/tech-list';
import { IsoBoard } from '@/components/molecules/iso-board';
import { formatPeriod } from '@/lib/format';
import { NotFoundPage } from './not-found-page';

export function CasePage() {
  const { ui, content, locale } = useBundle();
  const href = useHref();
  const { slug } = useParams();
  const index = content.projects.findIndex((p) => p.id === slug);
  const project = content.projects[index];
  if (!project) return <NotFoundPage />;
  const position = content.positions.find((p) => p.id === project.position);
  const next = content.projects[(index + 1) % content.projects.length]!;
  const facts = position && [
    [ui.work.role, position.role],
    [ui.work.period, formatPeriod(position.start, position.end, locale, ui.present)],
    [ui.work.domain, position.domain],
  ];

  return (
    <article className="shell pt-10 pb-24">
      <Link to={href('/#work')} className="inline-flex items-center gap-1.5 py-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" />
        {ui.work.back}
      </Link>
      <header className="mt-8 grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div>
          <h1 className="text-[clamp(2.1rem,1.5rem+2.4vw,3.6rem)]">{project.title}</h1>
          <p className="text-lead mt-5 max-w-2xl text-muted-foreground">{project.teaser}</p>
        </div>
        <div className="self-end text-sm">
          <p className="mb-3 font-medium">{project.kind === 'commercial' ? ui.work.commercial : ui.work.personal}</p>
          <dl className="grid gap-3">
            {facts?.map(([term, value]) => (
              <div key={term} className="grid grid-cols-[5rem_1fr] gap-3">
                <dt className="text-muted-foreground">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <figure className="mt-12">
        <div className="grid place-items-center overflow-hidden rounded-xl bg-plane px-2 py-6 sm:px-8">
          <IsoBoard className="max-w-4xl" spread={1.45} title={project.diagram.caption} nodes={project.diagram.nodes} edges={project.diagram.edges} />
        </div>
        <figcaption className="mt-3 text-sm text-muted-foreground">
          {project.diagram.caption}. {project.kind === 'commercial' ? ui.work.illustrative : ui.work.own}
        </figcaption>
      </figure>

      <div className="mt-14 grid gap-x-12 md:grid-cols-[14rem_minmax(0,44rem)]">
        {project.sections.map((s) => (
          <section key={s.id} className="col-span-full grid gap-x-12 gap-y-2 border-t py-7 md:grid-cols-subgrid">
            <h2 className="text-lg leading-snug">{ui.work.sections[s.id]}</h2>
            <div>
              {s.text && <p>{s.text}</p>}
              {s.points && (
                <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
                  {s.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
              {s.basis === 'commentary' && <p className="mt-2 text-sm text-muted-foreground">{ui.work.commentary}</p>}
            </div>
          </section>
        ))}
        <section className="col-span-full grid gap-x-12 gap-y-2 border-t py-7 md:grid-cols-subgrid">
          <h2 className="text-lg">{ui.work.stack}</h2>
          <TechList ids={project.technologies} className="text-base" />
        </section>
      </div>
      {project.kind === 'commercial' && <p className="border-t pt-6 text-sm text-muted-foreground">{ui.work.confidentiality}</p>}

      <p className="mt-16 text-sm text-muted-foreground">{ui.work.next}</p>
      <Link to={href(`/work/${next.id}`)} className="group mt-1 inline-flex items-center gap-3 text-2xl font-semibold tracking-tight">
        {next.title}
        <ArrowRightIcon className="size-6 transition-transform group-hover:translate-x-1" />
      </Link>
    </article>
  );
}
