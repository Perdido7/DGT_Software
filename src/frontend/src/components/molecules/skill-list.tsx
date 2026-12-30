import { useBundle } from '@/app/bundle';
import { Twig } from '@/components/atoms/twig';
import type { SkillArea } from '@/lib/skills';
import { cn } from '@/lib/utils';

/** For a word in the middle of a list. An abbreviation such as MACH stays. */
const withoutCapital = (label: string) => (/^\p{Lu}{2}/u.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1));

/** The technologies of one area, each with its level as a twig. Practices have no level and stand apart. */
export function SkillList({ area, className }: { area: SkillArea; className?: string }) {
  const { ui } = useBundle();
  return (
    <div className={className}>
      {area.leveled.length > 0 && (
        <ul>
          {area.leveled.map(({ id, label, level }) => (
            <li key={id} className="flex items-center gap-2.5 py-px leading-snug">
              <Twig level={level} />
              <span className="font-medium">
                {label}
                <span className="sr-only">, {ui.skills.level({ level })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {area.practices.length > 0 && (
        <p className={cn('text-pretty', area.leveled.length > 0 && 'mt-2 text-[0.9375rem] leading-normal text-muted-foreground')}>
          {area.leveled.length > 0 && `${ui.skills.also}: `}
          {area.practices.map((t, i) => (i > 0 || area.leveled.length > 0 ? withoutCapital(t.label) : t.label)).join(', ')}
        </p>
      )}
    </div>
  );
}
