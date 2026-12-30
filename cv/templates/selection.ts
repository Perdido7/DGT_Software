import type { Position } from '../../content/schema/index.ts';

export interface PremiumDetail {
  bullets: string[];
  engagements: Position['engagements'];
}

// Sentences page two can spare: the summary, a selected achievement or an engagement already says the same.
const alreadyTold: Record<string, (p: Position) => string[]> = {
  'smart-communications': (p) => [...p.architecture.slice(0, 1), ...p.responsibilities.slice(2, 3)],
  'intive-senior': (p) => p.leadership.slice(0, 1),
};

/** The second paragraph sums up what the achievements right below it show, so page one leaves it to the ATS version. */
export const premiumSummary = (paragraphs: string[]) => paragraphs.filter((_, i) => i !== 1);

/** Page one ends after this many roles; the rest of the CV belongs to page two. */
export const rolesOnFirstPage = 1;

/** How much of a role the two-page CV shows. The ATS version always carries everything. */
export function premiumDetail(p: Position, index: number): PremiumDetail {
  const skip = new Set(alreadyTold[p.id]?.(p));
  if (index < 3)
    return {
      // Engagements already describe the hands-on work, so the general responsibilities would only repeat them.
      bullets: [
        ...p.achievements,
        ...p.architecture,
        ...(p.engagements.length ? [] : p.responsibilities),
        ...p.leadership,
      ].filter((b) => !skip.has(b)),
      engagements: p.engagements,
    };
  if (index === 3) return { bullets: [], engagements: p.engagements };
  return { bullets: [], engagements: [] };
}
