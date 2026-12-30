/*
 * The level of a technology in the skills section, from the years of work with it.
 * This is the only place with the thresholds. One set for all technologies: a level begins at so many years.
 */
export const levelYears = [0, 1, 3, 7, 10] as const;
export type Level = 1 | 2 | 3 | 4 | 5;

interface Period {
  start: string;
  end: string | null;
}

const months = (value: string) => {
  const [year = 0, month = 1] = value.split('-').map(Number);
  return year * 12 + month - 1;
};

/** Years covered by at least one of the periods, given as months such as 2020-07. Gaps do not count, and an overlap counts once. */
export function yearsIn(periods: Period[], today: string): number {
  let [total, covered] = [0, 0];
  for (const { start, end } of [...periods].sort((a, b) => a.start.localeCompare(b.start))) {
    const [from, to] = [Math.max(months(start), covered), months(end ?? today)];
    total += Math.max(0, to - from);
    covered = Math.max(covered, to);
  }
  return total / 12;
}

export const levelOf = (years: number) => levelYears.filter((from) => years >= from).length as Level;
