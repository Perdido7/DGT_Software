import type { ReactNode } from 'react';

import { useBundle } from '@/app/bundle';
import { CvTable } from '@/components/molecules/cv-table';
import { Portrait } from '@/components/atoms/portrait';
import { CvMenu } from '@/components/molecules/cv-menu';
import { ProfileLinks } from '@/components/molecules/profile-links';
import { TechnologyGroups } from '@/components/molecules/technology-groups';
import { analytics } from '@/lib/analytics';
import { formatPeriod } from '@/lib/format';

export function RecruiterPage() {
  const { ui, content, locale } = useBundle();
  const { profile, positions } = content;
  const t = ui.recruiter;
  const [recent, earlier] = [positions.slice(0, 3), positions.slice(3)];
  const architecture = positions.flatMap((p) => p.architecture.map((text) => ({ text, company: p.company }))).slice(0, 5);

  return (
    <div className="shell pt-10 pb-24 sm:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="flex gap-5 sm:items-end sm:gap-7">
          <div className="w-24 shrink-0 sm:w-32">
            <Portrait sizes="8rem" className="rounded-lg" />
          </div>
          <div>
            <h1 className="text-[clamp(2rem,1.5rem+2vw,3.1rem)]">{profile.identity.fullName}</h1>
            <p className="mt-2 text-xl font-medium">{profile.identity.headline}</p>
            <p className="text-muted-foreground">{profile.identity.positioning.join(', ')}</p>
          </div>
        </div>
        <CvMenu />
      </header>

      <div className="mt-10 grid gap-x-16 gap-y-12 border-t pt-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-11">
          <Block title={t.summary}>
            <p className="text-lead">{profile.summary.brief}</p>
          </Block>
          <Block title={t.results}>
            <ul className="space-y-3">
              {profile.achievements.map((a) => (
                <li key={a.id}>
                  <strong className="font-semibold">{a.title}.</strong> <span className="text-muted-foreground">{a.text}</span>
                </li>
              ))}
            </ul>
          </Block>
          <Block title={t.skills}>
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[11rem_1fr]">
              {profile.competencies.map((c) => (
                <div key={c.id} className="contents">
                  <dt className="font-semibold">{c.title}</dt>
                  <dd className="max-sm:-mt-3">
                    <TechnologyGroups area={c} without={['this-site']} />
                  </dd>
                </div>
              ))}
            </dl>
          </Block>
          <Block title={t.recent}>
            <ol className="space-y-6">
              {recent.map((p) => (
                <li key={p.id}>
                  <h3 className="text-lg">
                    {p.role}, {p.company}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {[formatPeriod(p.start, p.end, locale, ui.present), p.client && `${ui.experience.client}: ${p.client}`, p.domain].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-1.5">{p.summary}</p>
                </li>
              ))}
            </ol>
            <h3 className="mt-7 text-base">{t.earlier}</h3>
            <ul className="mt-1.5 text-muted-foreground">
              {earlier.map((p) => (
                <li key={p.id}>
                  {p.role}, {p.company}, {formatPeriod(p.start, p.end, locale, ui.present)}
                </li>
              ))}
            </ul>
          </Block>
          <Block title={t.architecture}>
            <ul className="space-y-2">
              {architecture.map((a) => (
                <li key={a.text}>
                  {a.text} <span className="text-muted-foreground">({a.company})</span>
                </li>
              ))}
            </ul>
          </Block>
        </div>

        <aside className="space-y-8 max-lg:border-t max-lg:pt-8">
          <Block title={ui.contact.title}>
            <a className="link break-all" href={`mailto:${profile.contact.email}`} onClick={() => analytics.once('contact_click', 'email')}>
              {profile.contact.email}
            </a>
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              <ProfileLinks repository />
            </p>
          </Block>
          <Block title={t.cooperation}>
            {profile.cooperation.map((c) => (
              <p key={c}>{c}</p>
            ))}
          </Block>
          <Block title={t.availability}>
            <p>{profile.availability ?? t.availabilityAsk}</p>
          </Block>
          <Block title={t.roles}>
            <ul>
              {profile.targetRoles.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Block>
          <Block title={t.direction}>
            <p>{profile.summary.direction}</p>
          </Block>
          <Block title={t.education}>
            {profile.education.map((e) => (
              <p key={e.start} className="mb-1.5">
                {e.degree}, {e.field}. {e.school}
              </p>
            ))}
          </Block>
          <Block title={t.languages}>
            {profile.languages.map((l) => (
              <p key={l.name}>
                {l.name}, {l.level}
              </p>
            ))}
          </Block>
        </aside>
      </div>
      <div className="mt-16 max-w-2xl">
        <CvTable />
      </div>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 text-xl">{title}</h2>
      {children}
    </section>
  );
}
