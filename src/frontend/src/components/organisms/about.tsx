import { useBundle } from '@/app/bundle';
import { Section } from '@/components/atoms/section';

export function About() {
  const { ui, content } = useBundle();
  const { about, principles } = content.practice;
  return (
    <Section id="about" title={ui.about.title} className="border-t">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <div>
          <p className="text-[clamp(1.4rem,1.1rem+1.2vw,2rem)] leading-[1.25] font-medium tracking-tight">{about.lead}</p>
          <div className="mt-8 space-y-5 text-muted-foreground">
            {about.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p>{about.outside}</p>
          </div>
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
