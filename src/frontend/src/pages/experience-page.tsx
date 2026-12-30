import { HydrateNear } from '@/components/atoms/hydrate-near';
import { Areas } from '@/components/organisms/areas';
import { Experience } from '@/components/organisms/experience';

export default function ExperiencePage() {
  return (
    <>
      <Experience />
      <HydrateNear id="areas">
        <Areas />
      </HydrateNear>
    </>
  );
}
