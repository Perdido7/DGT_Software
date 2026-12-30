import { leafSprites } from '@/lib/tree/tree';
import { cn } from '@/lib/utils';

const tones = {
  recent: { fill: 'var(--leaf-4)', stroke: 'var(--leaf-1)' },
  declared: { fill: 'var(--leaf-4)', stroke: 'var(--leaf-1)' },
  earlier: { fill: 'var(--autumn)', stroke: 'var(--autumn-rib)' },
  'this-site': { fill: 'none', stroke: 'var(--leaf-4)' },
};

/** One small leaf, for lists that belong to the tree. The colour repeats what the text next to it says. */
export const Leaf = ({ tone = 'recent', className }: { tone?: keyof typeof tones; className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={cn('size-3.5 shrink-0', className)}>
    <path d="M2 14C1 6 6 2 14.5 1.5 14 10 10 15 2 14z" fill={tones[tone].fill} stroke={tone === 'this-site' ? tones[tone].stroke : undefined} />
    <path d="M2 14C6 9.5 9.5 6 12 4" fill="none" stroke={tones[tone].stroke} strokeWidth="1" />
  </svg>
);

/** Leaf clusters for `<use href="#leaf-0">`. Rendered once on a page that shows a branch or the tree. */
export function LeafSprites() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {leafSprites().map((s, i) => (
          <g key={i} id={`leaf-${i}`}>
            <path d={s.leaves} />
            <path d={s.veins} fill="none" stroke="var(--leaf-1)" strokeOpacity=".55" strokeWidth=".8" />
          </g>
        ))}
      </defs>
    </svg>
  );
}
