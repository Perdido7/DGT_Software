import { HydrateNear } from '@/components/atoms/hydrate-near';
import { LeafSprites } from '@/components/atoms/leaf';
import { About } from '@/components/organisms/about';
import { CaseStudies } from '@/components/organisms/case-studies';
import { Contact } from '@/components/organisms/contact';
import { Hero } from '@/components/organisms/hero';
import { Practice } from '@/components/organisms/practice';
import { Roadmap } from '@/components/organisms/roadmap';

/** One story: who I am, how I got here, what came out of it, how I work, how to reach me. */
const belowTheFold = { about: About, roadmap: Roadmap, work: CaseStudies, practice: Practice, contact: Contact };

export function HomePage() {
  return (
    <>
      <LeafSprites />
      <Hero />
      {Object.entries(belowTheFold).map(([id, Section]) => (
        <HydrateNear key={id} id={id}>
          <Section />
        </HydrateNear>
      ))}
    </>
  );
}
