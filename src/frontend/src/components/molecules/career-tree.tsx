import { memo } from 'react';

import { groundAt, STAGES, theTree, VIEW, drawWood, leafTransform, type Leaf } from '@/lib/tree/tree';

/** The complete tree. `useTreeGrowth` takes it back to the roots and lets it grow while the visitor reads. */
export const CareerTree = memo(function CareerTree() {
  const tree = theTree();
  const wood = drawWood(tree, STAGES);
  const ground = Array.from({ length: 13 }, (_, i) => 40 + i * 76.7).map((x) => `${x.toFixed(1)} ${groundAt(x).toFixed(1)}`);
  return (
    <svg viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`} className="size-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="soil" gradientUnits="userSpaceOnUse" cx="500" cy="800" r="1" gradientTransform="translate(500 800) scale(450 205) translate(-500 -800)">
          <stop offset="0" stopColor="var(--soil)" />
          <stop offset=".7" stopColor="var(--soil)" />
          <stop offset="1" stopColor="var(--soil)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={`M${ground.join('L')}V1010H40Z`} fill="url(#soil)" />
      <Foliage leaves={tree.leaves.filter((l) => l.behind)} />
      <path data-wood="body" d={wood.body} fill="var(--bark)" />
      <path data-wood="shade" d={wood.shade} fill="var(--bark-shade)" />
      <path data-wood="grooves" d={wood.grooves} fill="none" stroke="var(--bark-groove)" strokeWidth="1.7" strokeLinecap="round" />
      <path data-wood="ridges" d={wood.ridges} fill="none" stroke="var(--bark-ridge)" strokeWidth="1.6" strokeLinecap="round" />
      <path d={tree.grass} fill="var(--grass)" />
      <Foliage leaves={tree.leaves.filter((l) => !l.behind)} />
    </svg>
  );
});

/** Leaves are sorted by tone, so one group per tone keeps their order and the document small. */
function Foliage({ leaves }: { leaves: Leaf[] }) {
  return (
    <g data-leaves="">
      {[1, 2, 3, 4, 5, 6].map((tone) => (
        <g key={tone} fill={`var(--leaf-${tone})`}>
          {leaves
            .filter((l) => l.tone === tone)
            .map((l, i) => (
              <use key={i} href={`#leaf-${l.sprite}`} transform={leafTransform(l, l.shed ? 0 : 1)} />
            ))}
        </g>
      ))}
    </g>
  );
}
