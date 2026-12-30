import type { CSSProperties } from 'react';

import { blade, branchAt, branchPiece, BRANCH_HEIGHT } from '@/lib/tree/sprig';
import { cn } from '@/lib/utils';

const COLUMNS = 4;

/** Placed by hand, so that no two neighbours look alike. `share` is the place on the piece of branch. */
const leaves = [
  { share: 0.1, angle: 21, length: 222, width: 124, bend: -7 },
  { share: 0.13, angle: 12, length: 204, width: 116, bend: 8 },
  { share: 0.08, angle: 24, length: 210, width: 120, bend: 6 },
  { share: 0.1, angle: 14, length: 196, width: 112, bend: -8 },
  { share: 0.1, angle: 13, length: 212, width: 120, bend: 7 },
  { share: 0.08, angle: 23, length: 216, width: 122, bend: -6 },
  { share: 0.12, angle: 14, length: 224, width: 128, bend: -7 },
  { share: 0.09, angle: 20, length: 206, width: 118, bend: 8 },
].map((leaf) => ({ ...leaf, drawing: blade(leaf) }));

/** Small leaves where the large one grows out: sprite, tone, angle and scale. */
const twigs = [
  [[0, 4, -62, 1], [2, 5, 150, 0.75]],
  [[1, 5, -48, 0.95]],
  [[3, 4, 128, 0.9], [0, 6, -80, 0.7]],
  [[2, 5, -58, 1]],
  [[1, 5, -100, 0.9], [3, 6, 178, 0.7]],
  [[4, 4, -45, 1]],
  [[2, 4, -72, 1.05]],
  [[3, 5, -52, 0.95]],
] as const;

const pieces = Array.from({ length: COLUMNS }, (_, i) => branchPiece(i));

/** One area: its title on a leaf, with the piece of branch or stem the leaf hangs on. */
export function SkillLeaf({ index, title }: { index: number; title: string }) {
  const { share, drawing } = leaves[index % leaves.length]!;
  const column = index % COLUMNS;
  // The second row reaches in from the other side.
  const mirrored = Math.floor(index / COLUMNS) % 2 === 1;
  const piece = pieces[mirrored ? COLUMNS - 1 - column : column]!;
  const y = mirrored ? branchAt(COLUMNS - 1 - column, 1 - share) : branchAt(column, share);
  return (
    <div style={{ '--bottom': `${drawing.bottom}px` } as CSSProperties} className="relative h-[calc(var(--bottom)+1.75rem)] sm:max-lg:h-[calc(var(--bottom)+0.75rem)] lg:h-44">
      <svg
        viewBox={`0 0 100 ${BRANCH_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cn('absolute top-0 left-0 h-16 w-full overflow-visible max-lg:hidden', mirrored && '-scale-x-100')}
      >
        <path d={piece.body} fill="var(--bark)" />
        <path d={piece.shade} fill="var(--bark-shade)" />
      </svg>
      <h3
        style={{ '--x': `${share * 100}%`, '--y': `${y}px` } as CSSProperties}
        className="absolute top-3 left-2 h-(--bottom) w-60 lg:top-(--y) lg:left-(--x)"
      >
        <svg width="240" height={drawing.bottom} aria-hidden="true" className="absolute top-0 left-0 max-w-none overflow-visible">
          <path d={drawing.stalk} fill="none" stroke="var(--leaf-3)" strokeWidth="4" strokeLinecap="round" />
          {twigs[index % twigs.length]!.map(([sprite, tone, angle, scale]) => (
            <use key={angle} href={`#leaf-${sprite}`} fill={`var(--leaf-${tone})`} transform={`rotate(${angle})scale(${scale})`} />
          ))}
          <path data-blade d={drawing.outline} fill="var(--blade)" />
          <path d={drawing.shadow} fill="var(--blade-shadow)" />
          <path d={drawing.veins} fill="none" stroke="var(--blade-rib)" strokeOpacity=".7" />
          <path d={drawing.rib} fill="none" stroke="var(--blade-rib)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span
          style={{ left: drawing.middle[0], top: drawing.middle[1] }}
          className="absolute w-34 -translate-1/2 text-center text-lg leading-tight text-(--blade-text)"
        >
          {title}
        </span>
      </h3>
    </div>
  );
}
