import { memo } from 'react';
import type { NodeKind } from '@portfolio/content';

import { boxFaces, partsByKind, project, UNIT } from '@/lib/iso/geometry';
import type { NodeStatus } from '@/lib/sim/simulation';

interface Props {
  kind: NodeKind;
  x: number;
  y: number;
  status?: NodeStatus;
  queue?: number;
  selected?: boolean;
}

const accentByKind: Partial<Record<NodeKind, string>> = {
  broker: 'var(--event)', worker: 'var(--event)', database: 'var(--data)', cache: 'var(--data)', pipeline: 'var(--event)', cloud: 'var(--data)',
};

export const IsoNode = memo(function IsoNode({ kind, x, y, status = 'ok', queue = 0, selected }: Props) {
  const down = status === 'down';
  const accent = down ? 'var(--failure)' : (accentByKind[kind] ?? 'var(--request)');
  const edge = down ? 'var(--failure)' : status === 'warn' ? accent : 'var(--block-edge)';
  const [cx, cy] = project(x, y);

  return (
    <g opacity={status === 'off' ? 0.28 : 1} style={{ transition: 'opacity 300ms' }}>
      <ellipse
        cx={cx}
        cy={cy}
        rx={UNIT * 1.12}
        ry={UNIT * 0.64}
        fill={selected || down ? accent : 'var(--background)'}
        fillOpacity={selected ? 0.22 : down ? 0.16 : 0.35}
        stroke={selected ? accent : 'none'}
      />
      <g stroke={edge} strokeWidth={0.9} strokeLinejoin="round" strokeDasharray={status === 'off' ? '3 3' : undefined}>
        {partsByKind[kind].map((part, i) => {
          if (part.shape === 'cylinder') {
            const [px, top] = project(x, y, part.z + part.h);
            const [, bottom] = project(x, y, part.z);
            const [rx, ry] = [part.r * UNIT * 1.22, part.r * UNIT * 0.7];
            return part.accent ? (
              <ellipse key={i} cx={px} cy={top} rx={rx} ry={ry} fill={accent} stroke="none" opacity={down ? 0.5 : 1} />
            ) : (
              <g key={i}>
                <path d={`M${px - rx} ${top}V${bottom}A${rx} ${ry} 0 0 0 ${px + rx} ${bottom}V${top}`} fill="var(--block-left)" />
                <ellipse cx={px} cy={top} rx={rx} ry={ry} fill="var(--block-top)" />
              </g>
            );
          }
          const faces = boxFaces({ ...part, x: x + part.x, y: y + part.y });
          return part.accent ? (
            <path key={i} d={faces.top} fill={accent} stroke="none" opacity={down ? 0.5 : 1} />
          ) : (
            <g key={i}>
              <path d={faces.left} fill="var(--block-left)" />
              <path d={faces.right} fill="var(--block-right)" />
              <path d={faces.top} fill="var(--block-top)" />
            </g>
          );
        })}
      </g>
      {queue > 0 && <Queue x={x} y={y} base={kind === 'broker' ? 0.16 : 0.95} count={queue} />}
    </g>
  );
});

const PER_LAYER = 10;

function Queue({ x, y, base, count }: { x: number; y: number; base: number; count: number }) {
  const items = Array.from({ length: Math.min(count, 30) }, (_, i) => {
    const slot = i % PER_LAYER;
    return { x: x - 0.64 + Math.floor(slot / 2) * 0.32, y: y - 0.17 + (slot % 2) * 0.34, z: base + Math.floor(i / PER_LAYER) * 0.24 };
  });
  return (
    <g stroke="var(--background)" strokeWidth={0.6}>
      {items.map((item, i) => {
        const faces = boxFaces({ ...item, w: 0.24, d: 0.24, h: 0.2 });
        return (
          <g key={i} fill="var(--event)">
            <path d={faces.left} opacity={0.75} />
            <path d={faces.right} opacity={0.55} />
            <path d={faces.top} />
          </g>
        );
      })}
    </g>
  );
}
