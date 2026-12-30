import type { Point } from './geometry';

/*
 * The leaves of the skills section. One is drawn in pixels from the point where it hangs on the branch, so that its
 * title fits at every width of the page. The branch itself is stretched: every leaf brings its own piece of it.
 */
export interface Blade {
  outline: string;
  /** The half turned away from the light. */
  shadow: string;
  rib: string;
  veins: string;
  stalk: string;
  /** The lowest point. */
  bottom: number;
  /** Where the title stands. */
  middle: Point;
}

interface Shape {
  /** Degrees below the horizontal. */
  angle: number;
  length: number;
  width: number;
  /** Sideways bend of the middle rib. */
  bend: number;
}

type Bow = [Point, Point, Point, Point];
const bow = (...points: Bow): Bow => points;

/** Along the leaf from 0 to 1 and across it in widths: from the stalk to the tip above the rib, and back below it. */
const edge: Record<'upper' | 'lower', [Point, Point, Point][]> = {
  upper: [
    [[0.02, -0.42], [0.3, -0.62], [0.5, -0.47]],
    [[0.7, -0.33], [0.82, -0.08], [1, 0]],
  ],
  lower: [
    [[0.8, 0.1], [0.72, 0.36], [0.46, 0.5]],
    [[0.24, 0.61], [0, 0.38], [0, 0]],
  ],
};

/** Distance from the rib to the edge, `along` the leaf. */
function reachAt(side: Bow[], along: number) {
  let nearest: Point = [0, 0];
  for (const points of side) {
    for (let t = 0; t <= 1; t += 0.05) {
      const weights = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      const p = [0, 1].map((axis) => points.reduce((sum, point, i) => sum + weights[i]! * point[axis]!, 0)) as unknown as Point;
      if (Math.abs(p[0] - along) < Math.abs(nearest[0] - along)) nearest = p;
    }
  }
  return nearest[1];
}

const r = (value: number) => Math.round(value * 10) / 10;

export function blade({ angle, length, width, bend }: Shape): Blade {
  const [sin, cos] = [Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)];
  const base: Point = [20, 24];
  /** From along and across the leaf to the page. Across is positive below the rib. */
  const at = (along: number, across: number): Point => {
    const y = across * width + bend * Math.sin(Math.PI * along);
    const x = along * length;
    return [base[0] + x * cos - y * sin, base[1] + x * sin + y * cos];
  };
  const xy = (p: Point) => `${r(p[0])} ${r(p[1])}`;
  const curve = (...points: Point[]) => `C${points.map(xy).join(' ')}`;
  const tip = at(1, 0);
  const rib = curve(at(0.33, 0), at(0.66, 0), tip);
  const upper = [bow([0, 0], ...edge.upper[0]!), bow([0.5, -0.47], ...edge.upper[1]!)];
  const lower = [bow([1, 0], ...edge.lower[0]!), bow([0.46, 0.5], ...edge.lower[1]!)];
  const draw = (bows: Bow[]) => bows.map(([, p, q, end]) => curve(at(...p), at(...q), at(...end))).join('');

  let veins = '';
  for (let i = 0; i < 6; i++) {
    const t = 0.1 + i * 0.13;
    for (const side of [upper, lower]) {
      const reach = 0.84 * reachAt(side, t + 0.15);
      const [from, turn, to] = [at(t, 0), at(t + 0.1, reach * 0.45), at(t + 0.15, reach)];
      veins += `M${xy(from)}Q${xy(turn)} ${xy(to)}`;
    }
  }
  return {
    outline: `M${xy(base)}${draw(upper)}${draw(lower)}Z`,
    shadow: `M${xy(base)}${rib}${draw(lower)}Z`,
    rib: `M${xy(base)}${rib}`,
    veins,
    stalk: `M0 0Q${xy([base[0] * 0.3, base[1] * 0.75])} ${xy(base)}`,
    bottom: Math.round(Math.max(tip[1], ...[0.2, 0.35, 0.5, 0.65].map((along) => at(along, reachAt(lower, along))[1]))),
    middle: at(0.455, 0),
  };
}

/** Height of the box for a piece of branch. */
export const BRANCH_HEIGHT = 64;

/** Middle of a branch over a row of four leaves, for x from 0 to 4. */
const branchY = (x: number) => 30 + 11 * Math.sin(x * 1.35 + 0.4) + 4 * Math.sin(x * 3.1);
const branchEnd = 4.07;
const branchRadius = (x: number) => (9.5 - 1.25 * x + 0.5 * Math.sin(x * 5)) * Math.min(1, Math.max(0, (branchEnd - x) / 0.14)) ** 0.5;

/** A piece of branch in a box of 100 by BRANCH_HEIGHT, for the leaf in `column`. The first piece begins far outside of the page. */
export function branchPiece(column: number, columns = 4) {
  const [from, to] = [column === 0 ? -1.2 : column - 0.01, column === columns - 1 ? branchEnd : column + 1];
  const steps = column === 0 ? 14 : 8;
  const [top, bottom]: [string[], string[]] = [[], []];
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    const radius = Math.max(0.4, branchRadius(x));
    const px = r((x - column) * 100);
    top.push(`${px} ${r(branchY(x) - radius)}`);
    bottom.unshift(`${px} ${r(branchY(x) + radius)}`);
  }
  const middle = bottom.map((point, i) => {
    const [x, y] = point.split(' ').map(Number) as Point;
    const upper = Number(top[top.length - 1 - i]!.split(' ')[1]);
    return `${x} ${r(upper + (y - upper) * 0.62)}`;
  });
  return { body: `M${top.join('L')}L${bottom.join('L')}Z`, shade: `M${middle.join('L')}L${[...bottom].reverse().join('L')}Z` };
}

/** Where a stalk meets the branch, in pixels from the top of the box. */
export const branchAt = (column: number, share: number) => r(branchY(column + share));
