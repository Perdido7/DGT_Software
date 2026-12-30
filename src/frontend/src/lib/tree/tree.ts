import { along, clamp, curve, lerp, mix, normals, randomFrom, smooth, softLine, type Point } from './geometry';

/*
 * The career as a tree. Time runs from 0 to STAGES: during stage n it moves from n to n + 1.
 * The skeleton is placed by hand, because it carries the meaning: which limb belongs to which part of the career.
 * Side branches, twigs and leaves grow from it with repeatable random numbers.
 */
export const STAGES = 8;
export const VIEW = { x: 40, y: -10, width: 920, height: 1010, ground: 806 };

type Keys = [time: number, reached: number][];

export interface Limb {
  points: Point[];
  radii: number[];
  /** How much of the length exists at a time. */
  growth: Keys;
  /** Thick enough to show bark. */
  bark: boolean;
}

export interface Leaf {
  x: number;
  y: number;
  angle: number;
  scale: number;
  sprite: number;
  /** 1 is deep shade, 5 is full light, 6 is a fresh shoot. */
  tone: number;
  born: number;
  /** The first leaves of the seedling are shed again. */
  shed?: number;
  behind: boolean;
}

interface Skeleton {
  stage: number;
  through: Point[];
  radius: [from: number, to: number];
  growth?: Keys;
  root?: boolean;
}

const trunk: Skeleton = {
  stage: 1,
  through: [[500, 822], [494, 735], [507, 640], [496, 545], [507, 450], [500, 368], [493, 292], [507, 218], [500, 140]],
  radius: [43, 2.5],
  growth: [[1.15, 0], [2, 0.14], [2.6, 0.36], [3.2, 0.44], [4.1, 0.54], [5, 0.62], [6.1, 0.72], [6.8, 1]],
};

const skeleton: Skeleton[] = [
  // Education: the deep roots.
  { stage: 0, root: true, through: [[488, 806], [452, 850], [388, 880], [318, 925], [262, 978]], radius: [21, 1.5] },
  { stage: 0, root: true, through: [[510, 806], [548, 858], [612, 884], [684, 922], [738, 980]], radius: [21, 1.5] },
  { stage: 0, root: true, through: [[500, 806], [507, 868], [491, 924], [503, 990]], radius: [22, 1.5] },
  // First job: the wide roots just under the surface.
  { stage: 1, root: true, through: [[482, 806], [418, 826], [334, 830], [246, 856], [158, 866]], radius: [19, 1.5] },
  { stage: 1, root: true, through: [[518, 806], [586, 824], [668, 834], [758, 852], [846, 862]], radius: [19, 1.5] },
  // DSR: the lowest limb.
  { stage: 2, through: [[501, 668], [436, 612], [352, 590], [268, 596], [192, 566]], radius: [17, 3] },
  // intive, 2017 to 2020.
  { stage: 3, through: [[503, 622], [572, 566], [662, 548], [748, 556], [824, 524]], radius: [18, 3] },
  // intive, 2020 to 2024: the longest role carries two limbs.
  { stage: 4, through: [[499, 545], [430, 470], [344, 436], [262, 430], [186, 392]], radius: [18, 3], growth: [[4.05, 0], [4.65, 1]] },
  { stage: 4, through: [[502, 515], [578, 444], [660, 408], [742, 394], [816, 352]], radius: [18, 3], growth: [[4.25, 0], [4.85, 1]] },
  // Smart Communications.
  { stage: 5, through: [[506, 450], [452, 368], [392, 306], [350, 236], [298, 188]], radius: [15, 2.5] },
  // Link Group: the right side of the crown. The top of the trunk grows at the same time.
  { stage: 6, through: [[503, 418], [566, 330], [618, 266], [668, 206], [728, 170]], radius: [15, 2.5] },
];

const LIGHT: Point = [-0.55, -0.83];
const middle: Point = [502, 370];

function limbOf({ through, radius: [from, to], stage, growth, root }: Skeleton, samples: number): Limb {
  const points = curve(through, samples);
  const trunkFlare = through === trunk.through;
  return {
    points,
    radii: points.map((_, i) => lerp(from, to, (i / samples) ** (root ? 0.6 : trunkFlare ? 0.95 : 0.8)) + (trunkFlare ? 30 * Math.exp(-i * 0.55) : root ? 0 : 7 * Math.exp(-i * 1.1))),
    growth: growth ?? [[stage + 0.08, 0], [stage + (root ? 0.85 : 0.7), 1]],
    bark: from > 13,
  };
}

export interface Tree {
  limbs: Limb[];
  /** From dark to light. */
  leaves: Leaf[];
  /** The same leaves in the order of the document: those behind the wood first. */
  drawn: Leaf[];
  grass: string;
}

export function growTree(seed = 20): Tree {
  const random = randomFrom(seed);
  const between = (a: number, b: number) => lerp(a, b, random());
  const limbs: Limb[] = [];
  const leaves: Leaf[] = [];

  const addLeaf = (at: Point, stage: number, born: number, extra: Partial<Leaf> = {}) => {
    const [dx, dy] = [(at[0] - middle[0]) / 360, (at[1] - middle[1]) / 300];
    const light = dx * LIGHT[0] + dy * LIGHT[1];
    const behind = extra.behind ?? random() < 0.36;
    const tone = Math.round(clamp(2.9 + light * 1.45 + between(-0.8, 0.8) - (behind ? 1.5 : 0), 1, 5));
    leaves.push({
      x: Math.round(at[0]), y: Math.round(at[1]), angle: Math.round(between(0, 360)), scale: Math.round(between(0.82, 1.2) * 100) / 100,
      sprite: Math.floor(random() * SPRITES), tone, born: Math.round(clamp(born, stage + 0.12, stage + 0.93) * 100) / 100, ...extra, behind,
    });
  };

  /** A side branch that leaves `parent` at sample `i` and bends towards the light. */
  const branch = (parent: Limb, i: number, side: number, length: number, radius: number, start: number, end: number, stage: number, depth: number) => {
    const at = parent.points[i]!;
    const before = parent.points[Math.max(0, i - 1)]!;
    let direction = Math.atan2(at[1] - before[1], at[0] - before[0]) + side * between(0.5, 0.95);
    const through: Point[] = [at];
    const parts = depth === 1 ? 4 : 3;
    for (let k = 0; k < parts; k++) {
      // Upwards is -90 degrees.
      const up = Math.atan2(Math.sin(-Math.PI / 2 - direction), Math.cos(-Math.PI / 2 - direction));
      direction += up * 0.2 + between(-0.26, 0.26);
      const last = through.at(-1)!;
      through.push([last[0] + Math.cos(direction) * (length / parts), last[1] + Math.sin(direction) * (length / parts)]);
    }
    const samples = depth === 1 ? 4 : 2;
    const points = curve(through, samples);
    const limb: Limb = { points, radii: points.map((_, k) => lerp(radius, 0.9, k / samples)), growth: [[start, 0], [end, 1]], bark: false };
    limbs.push(limb);

    if (depth === 1) {
      const twigs = Math.max(2, Math.round(length / 34));
      for (let k = 0; k < twigs; k++) {
        const s = Math.round(lerp(2, samples - 1, k / Math.max(1, twigs - 1)));
        branch(limb, s, (k % 2 ? 1 : -1) * Math.sign(side), length * between(0.34, 0.5), Math.max(1.6, radius * 0.45), lerp(start, end, 0.6), end + 0.12, stage, 2);
      }
      addLeaf(points[2]!, stage, end);
    }
    addLeaf(points.at(-1)!, stage, end + between(0, 0.12));
    if (depth === 2 || random() < 0.5) addLeaf(mix(points.at(-2)!, points.at(-1)!, 0.2), stage, end + between(0, 0.15));
  };

  for (const bone of [trunk, ...skeleton]) {
    const limb = limbOf(bone, bone === trunk ? 24 : bone.root ? 9 : 12);
    limbs.push(limb);
    const samples = limb.points.length - 1;
    const [start, end] = [limb.growth[0]![0], limb.growth.at(-1)![0]];

    if (bone.root) {
      for (let i = 3; i < samples; i++) rootlet(limb, i, i % 2 ? 1 : -1, lerp(start, end, i / samples), Math.min(end + 0.1, bone.stage + 0.98));
      continue;
    }
    const stage = bone === trunk ? 6 : bone.stage;
    for (let i = bone === trunk ? 15 : 4, side = 1; i <= samples - 1; i += i > 7 ? 1 : 2, side = -side) {
      const s = bone === trunk ? (i - 12) / (samples - 12) : i / samples;
      const born = bone === trunk ? 6.15 + s * 0.4 : lerp(start, end, s);
      branch(limb, i, side, between(92, 138) * lerp(1.05, 0.72, s), lerp(6.5, 3, s), born, Math.min(born + 0.3, stage + 0.88), stage, 1);
    }
    addLeaf(limb.points.at(-1)!, stage, end);
    addLeaf(limb.points.at(-2)!, stage, end);
  }

  function rootlet(parent: Limb, i: number, side: number, start: number, end: number) {
    const at = parent.points[i]!;
    const before = parent.points[i - 1]!;
    let direction = Math.atan2(at[1] - before[1], at[0] - before[0]) + side * between(0.4, 0.8);
    const length = between(38, 88);
    const through: Point[] = [at];
    for (let k = 0; k < 3; k++) {
      direction += between(-0.3, 0.3) + (Math.cos(direction) > 0 ? 0.1 : -0.1);
      const last = through.at(-1)!;
      const y = last[1] + Math.sin(direction) * (length / 3);
      through.push([last[0] + Math.cos(direction) * (length / 3), Math.max(VIEW.ground + 12, y)]);
    }
    const points = curve(through, 3);
    limbs.push({ points, radii: points.map((_, k) => lerp(Math.max(1.6, parent.radii[i]! * 0.5), 0.5, k / 3)), growth: [[start, 0], [end, 1]], bark: false });
  }

  // The seedling of the first job. Its leaves give way to the trunk.
  for (const [x, y, angle, scale] of [[484, 752, 200, 0.42], [507, 746, -20, 0.46], [489, 733, 250, 0.42], [499, 722, 300, 0.5]] as const)
    leaves.push({ x, y, angle, scale, sprite: 0, tone: 4, born: 1.78, shed: 2.75, behind: false });

  fillCrown();
  leaves.sort((a, b) => a.tone - b.tone);
  return { limbs, leaves, drawn: [...leaves.filter((l) => l.behind), ...leaves.filter((l) => !l.behind)], grass: growGrass(random) };

  /** Today: the gaps close and fresh shoots appear at the edge of the crown. */
  function fillCrown() {
    const tips = limbs.filter((l) => !l.bark && l.points.at(-1)![1] < 640).map((l) => l.points.at(-1)!);
    const distance = (a: Point, x: number, y: number) => Math.hypot(a[0] - x, a[1] - y);
    for (let tries = 0, added = 0; tries < 3000 && added < 74; tries++) {
      const at: Point = [between(130, 870), between(70, 600)];
      const inside = Math.hypot((at[0] - 502) / 385, (at[1] - 370) / 300) < 1 && !(Math.abs(at[0] - 502) < 70 && at[1] > 470);
      if (!inside || leaves.some((l) => distance(at, l.x, l.y) < 34) || !tips.some((t) => distance(t, ...at) < 105)) continue;
      added++;
      addLeaf(at, 7, 7 + between(0.12, 0.7), { behind: random() < 0.72 });
    }
    for (let i = 0; i < 15; i++) {
      const angle = lerp(-Math.PI * 1.02, Math.PI * 0.02, (i + between(0.2, 0.8)) / 15);
      const edge = tips.reduce((best, t) => {
        const score = (t[0] - 502) * Math.cos(angle) + (t[1] - 400) * 1.2 * Math.sin(angle);
        return score > best.score ? { score, at: t } : best;
      }, { score: -Infinity, at: tips[0]! });
      addLeaf([edge.at[0] + Math.cos(angle) * 14 + between(-16, 16), edge.at[1] + Math.sin(angle) * 14 + between(-10, 10)], 7, 7.3 + i * 0.035, { tone: 6, behind: false, scale: 0.8 });
    }
  }
}

function growGrass(random: () => number) {
  let d = '';
  for (let x = 96; x < 905; x += 4 + random() * 9) {
    const [height, lean] = [(6 + random() * 15) * (1 - (Math.abs(x - 500) / 430) ** 2 * 0.7), (random() - 0.5) * 12];
    const base = groundAt(x) + 3;
    d += softLine([[x - 1.8, base], [x + lean * 0.4, base - height * 0.6], [x + lean, base - height]]) + softLine([[x + lean, base - height], [x + lean * 0.4 + 1.8, base - height * 0.55], [x + 1.8, base]], 'L') + 'Z';
  }
  return d;
}

/** Height of the ground: a low mound with the tree on it. */
export const groundAt = (x: number) => VIEW.ground + 4 + 13 * (1 - Math.cos(((x - 500) / 460) * 1.4));

let shared: Tree | undefined;
/** There is one career, so there is one tree. It is grown on first use, because pages without it should not pay for it. */
export const theTree = () => (shared ??= growTree());

export const leafTransform = ({ x, y, angle, scale }: Leaf, size = 1) => `translate(${x} ${y})rotate(${angle})scale(${Math.round(scale * size * 100) / 100})`;

const girth = (limb: Limb, time: number) => {
  const start = limb.growth[0]![0];
  return lerp(limb.bark ? 0.3 : 0.6, 1, smooth(clamp((time - start) / Math.min(4.5, STAGES - start))));
};

interface Shape {
  points: Point[];
  normals: Point[];
  radii: number[];
}

/** The part of a limb that exists at `time`, with a pointed end while it is still growing. */
function shapeAt(limb: Limb, time: number): Shape | null {
  const reached = along(limb.growth, time);
  if (reached <= 0.01) return null;
  const last = limb.points.length - 1;
  const visible = reached * last;
  const whole = Math.min(Math.floor(visible), last - 1);
  const points = [...limb.points.slice(0, whole + 1), mix(limb.points[whole]!, limb.points[whole + 1]!, visible - whole)];
  const scale = girth(limb, time);
  const radii = points.map((_, i) => {
    const position = Math.min(i, visible);
    const lower = Math.floor(position);
    const full = lerp(limb.radii[lower]!, limb.radii[Math.min(last, lower + 1)]!, position - lower) * scale;
    return reached >= 1 ? full : full * clamp((visible - position) / Math.max(1.5, Math.min(5, last * 0.45))) ** 0.7;
  });
  return { points, normals: normals(points), radii };
}

const offset = ({ points, normals, radii }: Shape, i: number, by: number): Point => {
  const [p, v, r] = [points[i]!, normals[i]!, radii[i]!];
  return [p[0] + v[0] * r * by, p[1] + v[1] * r * by];
};
const edge = (shape: Shape, by: number) => shape.points.map((_, i) => offset(shape, i, by));

export interface Wood {
  body: string;
  shade: string;
  grooves: string;
  ridges: string;
}

/** Everything made of wood at `time`, as four paths. */
export function drawWood({ limbs }: Tree, time: number): Wood {
  const wood: Wood = { body: '', shade: '', grooves: '', ridges: '' };
  limbs.forEach((limb, index) => {
    const shape = shapeAt(limb, time);
    if (!shape) return;
    // A twig ends in one point. There are almost 200 of them in every prerendered home page, so the second point is worth saving.
    wood.body += softLine(edge(shape, 1)) + softLine(edge(shape, -1).reverse().slice(limb.bark ? 0 : 1), 'L') + 'Z';
    if (!limb.bark) return;

    const middleNormal = shape.normals[Math.floor(shape.normals.length / 2)]!;
    const dark = middleNormal[0] * LIGHT[0] + middleNormal[1] * LIGHT[1] > 0 ? -1 : 1;
    wood.shade += softLine(edge(shape, dark)) + softLine(shape.points.map((_, i) => offset(shape, i, dark * (index ? lerp(1, 0.22, smooth(clamp(i / 3))) : 0.22))).reverse(), 'L') + 'Z';

    // Bark: long broken lines that follow the limb. The same seed at every time, so they do not flicker while it grows.
    const random = randomFrom(index * 97 + 5);
    const lines = index === 0 ? 11 : 5;
    for (let line = 0; line < lines; line++) {
      const across = lerp(-0.86, 0.86, (line + 0.5) / lines) + (random() - 0.5) * 0.12;
      for (let from = Math.floor(random() * 2) + (index ? 1 : 0); from < limb.points.length - 2; ) {
        const length = 2 + Math.floor(random() * 3);
        const wobble = Array.from({ length: length + 1 }, () => (random() - 0.5) * 0.2);
        const light = across * dark < -0.25 && random() < 0.55;
        const stretch = wobble.flatMap((w, k) => (from + k < shape.points.length - 1 && shape.radii[from + k]! > 5 ? [offset(shape, from + k, across + w)] : []));
        if (stretch.length > 1) wood[light ? 'ridges' : 'grooves'] += softLine(stretch);
        from += length + (random() < 0.5 ? 0 : 1);
      }
    }
  });
  return wood;
}

/** Size of a leaf cluster at `time`, from 0 to 1. */
export function leafSize({ born, shed }: Leaf, time: number) {
  const size = smooth(clamp((time - born) / 0.16));
  return shed ? size * (1 - smooth(clamp((time - shed) / 0.3))) : size;
}

export const SPRITES = 5;

/** Leaf clusters, reused in many sizes, angles and tones. Small enough to be part of every prerendered page that shows them. */
export function leafSprites(): { leaves: string; veins: string }[] {
  const random = randomFrom(77);
  const between = (a: number, b: number) => lerp(a, b, random());
  return Array.from({ length: SPRITES }, () => {
    let leaves = '';
    let veins = '';
    const count = 12;
    for (let i = 0; i < count; i++) {
      const direction = (i / count) * Math.PI * 2 + between(-0.35, 0.35);
      const from = i % 3 === 0 ? between(1, 6) : between(8, 21);
      const length = between(16, 23);
      const width = length * between(0.24, 0.31);
      const turn = direction + between(-0.7, 0.7);
      const base: Point = [Math.cos(direction) * from, Math.sin(direction) * from];
      const tip: Point = [base[0] + Math.cos(turn) * length, base[1] + Math.sin(turn) * length];
      const side = (s: number): Point => {
        const m = mix(base, tip, 0.42);
        return [m[0] - Math.sin(turn) * width * 1.55 * s, m[1] + Math.cos(turn) * width * 1.55 * s];
      };
      leaves += softLine([base, side(1), tip]) + softLine([tip, side(-1), base], 'L') + 'Z';
      veins += softLine([mix(base, tip, 0.12), mix(base, tip, 0.86)]);
    }
    return { leaves, veins };
  });
}
