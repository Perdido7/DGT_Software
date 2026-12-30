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

const round = (value: number) => Math.round(value * 10) / 10;

/** Numbers in the shortest form a path allows, because the prerendered page carries all of them. */
function numbers(values: number[]) {
  let text = '';
  for (const value of values) {
    const short = String(round(value)).replace(/^(-?)0\./, '$1.');
    text += text && !short.startsWith('-') ? ` ${short}` : short;
  }
  return text;
}

/** A soft line through the middle of every segment, with the points as handles. Written relative to the last point. */
export function softLine(points: Point[], start: 'M' | 'L' = 'M') {
  let [x, y] = [round(points[0]![0]), round(points[0]![1])];
  let d = start + numbers([x, y]);
  if (points.length === 2) return `${d}l${numbers([points[1]![0] - x, points[1]![1] - y])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const handle = points[i]!;
    const end = i === points.length - 2 ? points[i + 1]! : mix(handle, points[i + 1]!, 0.5);
    d += `q${numbers([handle[0] - x, handle[1] - y, end[0] - x, end[1] - y])}`;
    [x, y] = [round(x + round(end[0] - x)), round(y + round(end[1] - y))];
  }
  return d;
}
