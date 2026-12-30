import { About } from '@/components/organisms/about';
import { Achievements } from '@/components/organisms/achievements';
import { CaseStudies } from '@/components/organisms/case-studies';
import { Contact } from '@/components/organisms/contact';
import { Experience } from '@/components/organisms/experience';
import { Hero } from '@/components/organisms/hero';
import { Playground } from '@/components/organisms/playground';
import { Practice } from '@/components/organisms/practice';
import { TechnologyMap } from '@/components/organisms/technology-map';

export function HomePage() {
  return (
    <>
      <Hero />
      <Achievements />
      <Experience />
      <CaseStudies />
      <Playground />
      <About />
      <TechnologyMap />
      <Practice />
      <Contact />
    </>
  );
}
