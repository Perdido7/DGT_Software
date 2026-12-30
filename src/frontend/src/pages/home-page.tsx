import { HydrateNear } from '@/components/atoms/hydrate-near';
import { LeafSprites } from '@/components/atoms/leaf';
import { CaseStudies } from '@/components/organisms/case-studies';
import { Contact } from '@/components/organisms/contact';
import { Hero } from '@/components/organisms/hero';
import { Practice } from '@/components/organisms/practice';
import { Roadmap } from '@/components/organisms/roadmap';
import { Skills } from '@/components/organisms/skills';

/** One story: who I am, what I can do, how I got here, what came out of it, how I work, how to reach me. */
const belowTheFold = { skills: Skills, roadmap: Roadmap, work: CaseStudies, practice: Practice, contact: Contact };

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
