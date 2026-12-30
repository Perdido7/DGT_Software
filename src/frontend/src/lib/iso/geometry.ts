import type { NodeKind } from '@portfolio/content';

/** Pixels per grid unit in board space. */
export const UNIT = 46;
const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;

export type Point = [x: number, y: number];

export const project = (x: number, y: number, z = 0): Point => [(x - y) * COS * UNIT, (x + y) * SIN * UNIT - z * UNIT];

export const toPath = (points: Point[], close = true) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;

export interface Box {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** The three visible faces of a box centred on (x, y) and standing on z. */
export function boxFaces({ x, y, z, w, d, h }: Box) {
  const [x0, x1, y0, y1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2];
  return {
    top: toPath([project(x0, y0, z + h), project(x1, y0, z + h), project(x1, y1, z + h), project(x0, y1, z + h)]),
    left: toPath([project(x0, y1, z + h), project(x1, y1, z + h), project(x1, y1, z), project(x0, y1, z)]),
    right: toPath([project(x1, y0, z + h), project(x1, y1, z + h), project(x1, y1, z), project(x1, y0, z)]),
  };
}

export type Part = ({ shape: 'box'; accent?: boolean } & Box) | { shape: 'cylinder'; r: number; z: number; h: number; accent?: boolean };

const box = (w: number, d: number, h: number, z = 0, x = 0, y = 0, accent = false): Part => ({ shape: 'box', x, y, z, w, d, h, accent });

/** One silhouette per kind of component, shared by the 2D and 3D renderers. Dimensions are in grid units. */
export const partsByKind: Record<NodeKind, Part[]> = {
  client: [box(1.1, 0.9, 0.08), box(0.08, 0.8, 0.55, 0.08, -0.35), box(0.3, 0.6, 0.03, 0.08, 0.22, 0, true)],
  gateway: [box(0.5, 0.34, 0.75, 0, 0, -0.5), box(0.5, 1.34, 0.16, 0.75), box(0.5, 0.34, 0.75, 0, 0, 0.5), box(0.26, 1.1, 0.03, 0.91, 0, 0, true)],
  service: [box(1, 1, 0.34), box(0.72, 0.72, 0.2, 0.34), box(0.34, 0.34, 0.03, 0.54, 0, 0, true)],
  worker: [box(0.86, 0.86, 0.5), box(0.5, 0.16, 0.03, 0.5, 0, -0.18, true), box(0.5, 0.16, 0.03, 0.5, 0, 0.14, true)],
  broker: [box(1.7, 0.9, 0.16), box(1.7, 0.08, 0.12, 0.16, 0, -0.41), box(1.7, 0.08, 0.12, 0.16, 0, 0.41)],
  database: [
    { shape: 'cylinder', r: 0.55, z: 0, h: 0.26 },
    { shape: 'cylinder', r: 0.55, z: 0.31, h: 0.26 },
    { shape: 'cylinder', r: 0.55, z: 0.62, h: 0.26 },
    { shape: 'cylinder', r: 0.2, z: 0.88, h: 0.03, accent: true },
  ],
  cache: [box(1, 1, 0.1), box(1, 1, 0.1, 0.2), box(1, 1, 0.1, 0.4), box(0.4, 0.4, 0.03, 0.5, 0, 0, true)],
  external: [box(1.1, 1.1, 0.06), box(0.42, 0.42, 0.62, 0.06, -0.22, -0.22), box(0.42, 0.42, 0.4, 0.06, 0.24, -0.2), box(0.42, 0.42, 0.26, 0.06, -0.2, 0.26)],
  cloud: [box(1.4, 1.1, 0.12), box(0.55, 0.55, 0.42, 0.12, -0.32, -0.1), box(0.55, 0.55, 0.24, 0.12, 0.34, 0.12), box(0.3, 0.3, 0.03, 0.54, -0.32, -0.1, true)],
  security: [box(0.9, 0.9, 0.12), { shape: 'cylinder', r: 0.32, z: 0.12, h: 0.5 }, { shape: 'cylinder', r: 0.16, z: 0.62, h: 0.03, accent: true }],
  pipeline: [box(0.44, 0.6, 0.3, 0, -0.62), box(0.44, 0.6, 0.3), box(0.44, 0.6, 0.3, 0, 0.62), box(0.2, 0.3, 0.03, 0.3, 0.62, 0, true)],
};

export const heightOf = (kind: NodeKind) => Math.max(...partsByKind[kind].map((p) => p.z + p.h));

/** Screen distance from a node's centre up to the top of its silhouette, where the label starts. */
export const silhouetteTop = (kind: NodeKind) =>
  Math.max(
    ...partsByKind[kind].map((p) =>
      p.shape === 'box' ? -project(p.x - p.w / 2, p.y - p.d / 2, p.z + p.h)[1] : -project(0, 0, p.z + p.h)[1] + p.r * UNIT * 0.7,
    ),
  );

/** Orthogonal route between two nodes, like a trace on a circuit board. */
export function route(a: { x: number; y: number }, b: { x: number; y: number }): Point[] {
  if (Math.abs(a.x - b.x) < 0.01 || Math.abs(a.y - b.y) < 0.01) return [[a.x, a.y], [b.x, b.y]];
  const middle = (a.x + b.x) / 2;
  return [[a.x, a.y], [middle, a.y], [middle, b.y], [b.x, b.y]];
}

export function along(points: Point[], t: number): Point {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
  let left = lengths.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, t));
  for (let i = 0; i < lengths.length; i++) {
    const [from, to, length] = [points[i]!, points[i + 1]!, lengths[i]!];
    if (left <= length) return [from[0] + ((to[0] - from[0]) * left) / length, from[1] + ((to[1] - from[1]) * left) / length];
    left -= length;
  }
  return points.at(-1)!;
}
