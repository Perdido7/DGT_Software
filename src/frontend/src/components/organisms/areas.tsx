import { useBundle } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { formatMonth, formatPeriod } from '@/lib/format';

export function Areas() {
  const { ui, content, locale } = useBundle();
  const { education, courses, languages } = content.profile;
  return (
    <Section id="areas" title={ui.practice.areas} className="border-t">
      <dl className="grid gap-x-12 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_minmax(0,15rem)]">
        {content.practice.areas.map((a) => (
          <div key={a.id} className="col-span-full grid gap-x-12 gap-y-2 border-t py-6 md:grid-cols-subgrid">
            <dt className="text-lg leading-snug font-semibold tracking-tight">{a.title}</dt>
            <dd>{a.text}</dd>
            <dd className="text-sm text-muted-foreground md:col-start-2 lg:col-start-auto">
              <span className="sr-only">{ui.practice.basis}: </span>
              {a.basis}
            </dd>
          </div>
        ))}
      </dl>

      <h3 id="education" className="mt-20 text-2xl">
        {ui.education.title}
      </h3>
      <div className="mt-6 grid gap-x-12 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {education.map((e) => (
          <div key={e.start}>
            <p className="font-semibold">{e.degree}</p>
            <p>{e.field}</p>
            <p className="text-sm text-muted-foreground">
              {e.school}, {formatPeriod(e.start, e.end, locale, ui.present)}
            </p>
          </div>
        ))}
        {courses.map((c) => (
          <div key={c.title}>
            <p className="font-semibold">{ui.education.courses}</p>
            <p lang="en">{c.title}</p>
            <p className="text-sm text-muted-foreground">{formatMonth(c.date, locale)}</p>
          </div>
        ))}
        <div>
          <p className="font-semibold">{ui.education.languages}</p>
          {languages.map((l) => (
            <p key={l.name}>
              {l.name}, {l.level}
            </p>
          ))}
        </div>
      </div>
    </Section>
  );
}
