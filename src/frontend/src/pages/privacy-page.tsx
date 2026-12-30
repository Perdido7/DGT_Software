import { useBundle } from '@/app/bundle';

export function PrivacyPage() {
  const { ui, content } = useBundle();
  const { email } = content.profile.contact;
  return (
    <article className="shell py-16 sm:py-24">
      <h1 className="text-section">{ui.privacy.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{ui.privacy.updated}</p>
      <div className="mt-12 grid gap-x-12 md:grid-cols-[16rem_minmax(0,42rem)]">
        {ui.privacy.blocks.map((block) => (
          <section key={block.h} className="col-span-full grid gap-x-12 gap-y-3 border-t py-7 md:grid-cols-subgrid">
            <h2 className="text-lg">{block.h}</h2>
            <div className="space-y-4">
              {block.p.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </section>
        ))}
        <p className="border-t py-7 md:col-start-2">
          {ui.privacy.controller}{' '}
          <a className="link" href={`mailto:${email}`}>
            {email}
          </a>
          .
        </p>
      </div>
    </article>
  );
}
