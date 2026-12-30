export type Point = [x: number, y: number];

/** Repeatable random numbers, so the prerendered tree and the one in the browser are the same tree. */
export function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Value at `x` on straight lines between keys. Constant outside of them. */
export function along(keys: readonly (readonly [at: number, value: number])[], x: number) {
  const next = keys.findIndex(([at]) => at > x);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const [a, b] = [keys[next - 1]!, keys[next]!];
  return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
}

/** Catmull-Rom curve through the given points, as `count` + 1 samples. */
export function curve(through: Point[], count: number): Point[] {
  const at = (i: number) => through[clamp(i, 0, through.length - 1)]!;
  return Array.from({ length: count + 1 }, (_, n) => {
    const position = (n / count) * (through.length - 1);
    const i = Math.min(Math.floor(position), through.length - 2);
    const t = position - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const axis = (k: 0 | 1) =>
      0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return [axis(0), axis(1)];
  });
}

/** Unit vector to the left of the direction of growth at every point. */
export function normals(points: Point[]): Point[] {
  return points.map((_, i) => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dy) || 1;
    return [dy / length, -dx / length];
  });
}

const n = (value: number) => String(Math.round(value * 10) / 10);
const xy = (p: Point) => `${n(p[0])} ${n(p[1])}`;

/** A soft line through the middle of every segment, with the points as handles. */
export function softLine(points: Point[], start: 'M' | 'L' = 'M') {
  let d = start + xy(points[0]!);
  for (let i = 1; i < points.length - 1; i++) d += `Q${xy(points[i]!)} ${xy(i === points.length - 2 ? points[i + 1]! : mix(points[i]!, points[i + 1]!, 0.5))}`;
  return points.length === 2 ? d + `L${xy(points[1]!)}` : d;
}
