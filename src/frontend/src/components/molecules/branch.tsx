import { cn } from '@/lib/utils';

/** A twig of the career tree that reaches into the portrait. It announces the picture below. Decoration only. */
const leaves = [
  [22, 158, 10, 0.95, 2, 0], [58, 152, 200, 0.9, 3, 1], [40, 118, 80, 1, 3, 2], [92, 132, 300, 0.95, 4, 3], [84, 92, 150, 0.9, 4, 4],
  [128, 104, 40, 0.9, 5, 0], [118, 62, 220, 0.8, 5, 1], [158, 74, 110, 0.75, 4, 2], [152, 40, 330, 0.65, 6, 3], [186, 52, 60, 0.55, 6, 4],
] as const;

export function Branch({ className }: { className?: string }) {
  return (
    <svg viewBox="-20 0 240 200" aria-hidden="true" className={cn('overflow-visible', className)}>
      <path d="M-14 196C24 176 58 146 88 112 112 86 138 66 176 54 138 74 118 94 95 121 66 155 30 184-9 203Z" fill="var(--bark)" />
      <path d="M88 116C92 98 98 84 116 64 104 84 98 100 95 119ZM56 148C50 134 46 126 40 116 52 128 58 136 62 146Z" fill="var(--bark)" />
      {leaves.map(([x, y, angle, scale, tone, sprite]) => (
        <use key={x} href={`#leaf-${sprite}`} fill={`var(--leaf-${tone})`} transform={`translate(${x} ${y})rotate(${angle})scale(${scale})`} />
      ))}
    </svg>
  );
}
