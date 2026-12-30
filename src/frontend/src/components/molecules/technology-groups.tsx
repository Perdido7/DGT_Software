import type { PublicContent, Technology } from '@portfolio/content';

import { useBundle } from '@/app/bundle';
import { Leaf } from '@/components/atoms/leaf';
import { cn } from '@/lib/utils';

type Area = PublicContent['profile']['competencies'][number];

/**
 * The technologies of an area. Those from recent roles stand alone; all others carry a label, so nobody takes an old one,
 * or one without a role behind it, for current commercial experience.
 */
export function TechnologyGroups({ area, className, without = [] }: { area: Area; className?: string; without?: Technology['usage'][] }) {
  const { ui, content } = useBundle();
  const all = content.technologies.items.filter((t) => area.technologies.includes(t.id)).sort((a, b) => area.technologies.indexOf(a.id) - area.technologies.indexOf(b.id));
  const names = (usage: Technology['usage']) => (without.includes(usage) ? [] : all.filter((t) => t.usage === usage).map((t) => t.label));
  const recent = names('recent');
  return (
    <div className={className}>
      {recent.length > 0 && <p className="font-medium">{recent.join(', ')}</p>}
      {(['declared', 'earlier', 'this-site'] as const).map((usage) => {
        const list = names(usage);
        const label = (usage === 'declared' && area.declared) || ui.skills.groups[usage];
        return (
          list.length > 0 && (
            <p key={usage} className={cn('text-[0.9375rem] text-muted-foreground', recent.length > 0 && 'mt-1.5')}>
              <Leaf tone={usage} className="mr-1.5 inline align-[-0.15em]" />
              {label}: <span className="text-foreground">{list.join(', ')}</span>
            </p>
          )
        );
      })}
    </div>
  );
}
