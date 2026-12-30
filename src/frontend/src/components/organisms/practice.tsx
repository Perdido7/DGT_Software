import { ArrowRightIcon } from 'lucide-react';
import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { Section } from '@/components/atoms/section';

export function Practice() {
  const { ui, content } = useBundle();
  const href = useHref();
  const { lead, decisions, principles, ai, teams, outside } = content.practice;
  const tools = content.technologies.items.filter((t) => ai.technologies.includes(t.id));
  return (
    <Section id="practice" title={ui.practice.title} intro={ui.practice.intro} className="border-t">
      <div className="rounded-xl border border-brand/35 bg-brand/8 p-6 sm:p-10">
        <h3 className="text-2xl">{ui.practice.ai}</h3>
        <p className="text-lead mt-4 max-w-3xl">{ai.lead}</p>
        <dl className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-3">
          {ai.points.map((p) => (
            <div key={p.id}>
              <dt className="text-lg font-semibold tracking-tight">{p.title}</dt>
              <dd className="mt-1.5 text-muted-foreground">{p.text}</dd>
            </div>
          ))}
        </dl>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-brand/25 pt-5 font-medium">
          {tools.map((t) => (
            <li key={t.id}>{t.label}</li>
          ))}
        </ul>
      </div>

      <div className="mt-16 grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <div>
          <p className="text-[clamp(1.4rem,1.1rem+1.2vw,2rem)] leading-[1.25] font-medium tracking-tight">{lead}</p>
          {[decisions, teams, outside].map((text) => (
            <p key={text} className="mt-6 text-muted-foreground">
              {text}
            </p>
          ))}
          <Link to={href('/experience#areas')} className="link mt-6 inline-flex items-center gap-1.5 font-medium">
            {ui.practice.more}
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <dl className="divide-y border-y">
          {principles.map((p) => (
            <div key={p.id} className="py-6">
              <dt className="text-lg font-semibold tracking-tight">{p.title}</dt>
              <dd className="mt-2 text-muted-foreground">{p.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
