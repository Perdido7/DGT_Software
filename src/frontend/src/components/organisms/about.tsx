import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { Section } from '@/components/atoms/section';

export function About() {
  const { ui, content } = useBundle();
  const href = useHref();
  const { about } = content.practice;
  const companies = new Map(content.positions.map((p) => [p.id, p.company]));
  return (
    <Section id="about" title={ui.about.title} className="border-t">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-5">
          {about.paragraphs.map((p, i) => (
            <p key={p} className={i === 0 ? 'text-lead' : 'text-muted-foreground'}>
              {p}
            </p>
          ))}
          <p className="text-muted-foreground">{about.outside}</p>
        </div>
        <div>
          <h3 className="text-xl">{ui.about.results}</h3>
          <ul className="mt-5 grid gap-x-10 gap-y-8 border-t pt-6 sm:grid-cols-2">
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
        </div>
      </div>
    </Section>
  );
}
