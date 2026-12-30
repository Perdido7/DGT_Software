import { ArrowRightIcon } from 'lucide-react';
import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { TwigSprites } from '@/components/atoms/twig';
import { Owl } from '@/components/molecules/owl';
import { SkillLeaf } from '@/components/molecules/skill-leaf';
import { SkillList } from '@/components/molecules/skill-list';
import { skillAreas } from '@/lib/skills';
import { cn } from '@/lib/utils';

/** On a narrow screen the branch grows down along the list and gets thinner. */
function Stem({ index, last }: { index: number; last: boolean }) {
  const [top, bottom] = [10 - index, 9 - index];
  return (
    <svg
      viewBox="0 0 16 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn('absolute top-0 left-0 w-4 overflow-visible lg:hidden', last ? 'h-12' : 'h-full')}
    >
      <path d={`M${8 - top / 2} 0C${4 - top / 2} 30 ${12 - bottom / 2} 70 ${8 - bottom / 2} 100H${8 + bottom / 2}C${12 + bottom / 2} 70 ${4 + top / 2} 30 ${8 + top / 2} 0Z`} fill="var(--bark)" />
    </svg>
  );
}

/** Above the list on a narrow screen: the branch comes in from the right, where the owl sits, and bends down into the stem. */
const Bough = () => (
  <div className="relative h-22 lg:hidden" aria-hidden="true">
    <svg viewBox="0 0 48 40" className="absolute bottom-0 left-0 h-10 w-12 overflow-visible">
      <path d="M3 40.5C3 18 16 5 48.5 4V16C26 16 13 24 13 40.5Z" fill="var(--bark)" />
    </svg>
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute bottom-0 left-12 h-10 w-[calc(100%-3rem)] overflow-visible">
      <path d="M0 4C30 3 50 8 74 5S120-2 160-2V18C120 18 100 17 76 19S30 15 0 16Z" fill="var(--bark)" />
      <path d="M0 12C30 11 50 15 76 14S120 11 160 11V18C120 18 100 17 76 19S30 15 0 16Z" fill="var(--bark-shade)" />
    </svg>
  </div>
);

/** What I can do: a branch with one large leaf per area. Below their leaf stand the technologies, each with a twig that shows its level. */
export function Skills() {
  const { ui, content } = useBundle();
  const href = useHref();
  const t = ui.skills;
  return (
    <Section id="skills" title={t.title} intro={t.intro} className="overflow-clip border-t">
      <TwigSprites />
      <div className="relative">
        <Bough />
        <Owl className="absolute z-10 top-[-18px] right-[10%] lg:top-[-57px] lg:right-auto lg:left-[95.5%] lg:origin-[50%_77px] lg:-translate-x-1/2 lg:scale-112" />
        <ul className="lg:grid lg:grid-cols-4 lg:gap-y-8">
          {skillAreas(content).map((area, i, list) => (
            <li key={area.id} className="relative max-lg:pb-6 sm:max-lg:grid sm:max-lg:grid-cols-[17rem_1fr] sm:max-lg:items-center">
              <Stem index={i} last={i === list.length - 1} />
              <SkillLeaf index={i} title={area.title} />
              <SkillList area={area} className="max-lg:pl-8 lg:pr-4" />
            </li>
          ))}
        </ul>
      </div>
      <Link to={href('/lab#technology')} className="link mt-6 lg:mt-12 inline-flex items-center gap-1.5 font-medium">
        {t.map}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </Section>
  );
}
