import type { PublicContent, Technology } from '@portfolio/content';

type Leveled = Technology & { level: NonNullable<Technology['level']> };

export interface SkillArea {
  id: string;
  title: string;
  /** The highest level first. */
  leveled: Leveled[];
  practices: Technology[];
}

/** The areas of skills without what only this site uses. The map in the lab shows those, with the evidence next to them. */
export function skillAreas({ profile, technologies }: PublicContent): SkillArea[] {
  const byId = new Map(technologies.items.map((t) => [t.id, t]));
  return profile.competencies.map((area) => {
    const own = area.technologies.map((id) => byId.get(id)!).filter((t) => t.evidence !== 'this-site');
    return {
      id: area.id,
      title: area.title,
      leveled: own.filter((t): t is Leveled => t.level !== null).sort((a, b) => b.level - a.level),
      practices: own.filter((t) => t.practice),
    };
  });
}
