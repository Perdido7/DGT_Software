import { useBundle } from '@/app/bundle';

export function Achievements() {
  const { ui, content } = useBundle();
  const companies = new Map(content.positions.map((p) => [p.id, p.company]));
  return (
    <section aria-labelledby="achievements-title" className="py-20 sm:py-24">
      <div className="shell grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <h2 id="achievements-title" className="text-section">
          {ui.achievements.title}
        </h2>
        <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {content.profile.achievements.map((a) => (
            <li key={a.id}>
              <h3 className="text-xl">{a.title}</h3>
              <p className="mt-2.5 text-muted-foreground">{a.text}</p>
              <p className="mt-2.5 text-sm">
                {a.positions.map((id) => (
                  <a key={id} href={`#role-${id}`} className="link">
                    {companies.get(id)}
                  </a>
                ))}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
