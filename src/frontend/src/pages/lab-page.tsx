import { useUi } from '@/app/bundle';
import { HydrateNear } from '@/components/atoms/hydrate-near';
import { Playground } from '@/components/organisms/playground';
import { SystemModel } from '@/components/organisms/system-model';
import { TechnologyMap } from '@/components/organisms/technology-map';

export default function LabPage() {
  const { lab } = useUi();
  return (
    <>
      <header className="shell pt-14 pb-14 sm:pt-20">
        <h1 className="text-[clamp(2.1rem,1.5rem+2.4vw,3.6rem)]">{lab.title}</h1>
        <p className="text-lead mt-4 max-w-2xl text-muted-foreground">{lab.intro}</p>
      </header>
      <SystemModel />
      <HydrateNear id="playground">
        <Playground />
      </HydrateNear>
      <HydrateNear id="technology">
        <TechnologyMap />
      </HydrateNear>
    </>
  );
}
