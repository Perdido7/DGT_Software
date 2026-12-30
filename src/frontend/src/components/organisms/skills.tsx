import { ArrowRightIcon } from 'lucide-react';
import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { Section } from '@/components/atoms/section';
import { SkillLeaf } from '@/components/molecules/skill-leaf';
import { TechnologyGroups } from '@/components/molecules/technology-groups';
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

/** What I can do: a branch with one large leaf per area. The technologies are plain text below their leaf. */
export function Skills() {
  const { ui, content } = useBundle();
  const href = useHref();
  const t = ui.skills;
  const { recentSince } = content.technologies;
  return (
    <Section id="skills" title={t.title} intro={t.intro({ year: recentSince.slice(0, 4) })} className="overflow-clip border-t">
      <ul className="lg:grid lg:grid-cols-4 lg:gap-y-8">
        {content.profile.competencies.map((area, i, list) => (
          <li key={area.id} className="relative max-lg:pb-9 sm:max-lg:grid sm:max-lg:grid-cols-[17rem_1fr] sm:max-lg:items-center">
            <Stem index={i} last={i === list.length - 1} />
            <SkillLeaf index={i} title={area.title} />
            <TechnologyGroups area={area} className="max-lg:pl-9 lg:pr-6" />
          </li>
        ))}
      </ul>
      <Link to={href('/lab#technology')} className="link mt-12 inline-flex items-center gap-1.5 font-medium">
        {t.map}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Link>
    </Section>
  );
}
