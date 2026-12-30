import { HydrateNear } from '@/components/atoms/hydrate-near';
import { About } from '@/components/organisms/about';
import { Achievements } from '@/components/organisms/achievements';
import { CaseStudies } from '@/components/organisms/case-studies';
import { Contact } from '@/components/organisms/contact';
import { Experience } from '@/components/organisms/experience';
import { Hero } from '@/components/organisms/hero';
import { Playground } from '@/components/organisms/playground';
import { Practice } from '@/components/organisms/practice';
import { TechnologyMap } from '@/components/organisms/technology-map';

const belowTheFold = {
  'achievements-title': Achievements,
  experience: Experience,
  work: CaseStudies,
  playground: Playground,
  about: About,
  technology: TechnologyMap,
  practice: Practice,
  contact: Contact,
};

export function HomePage() {
  return (
    <>
      <Hero />
      {Object.entries(belowTheFold).map(([id, Section]) => (
        <HydrateNear key={id} id={id}>
          <Section />
        </HydrateNear>
      ))}
    </>
  );
}
