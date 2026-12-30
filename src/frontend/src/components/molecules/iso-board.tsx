import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { EdgeKind, NodeKind } from '@portfolio/content';

import { IsoNode } from '@/components/atoms/iso-node';
import { along, project, route, silhouetteTop, toPath, UNIT, type Point } from '@/lib/iso/geometry';
import type { Engine } from '@/lib/sim/engine';
import type { NodeState } from '@/lib/sim/simulation';
import { cn } from '@/lib/utils';

export interface IsoBoardNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  label: string;
}
export interface IsoBoardEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string | undefined;
}

interface Props {
  title: string;
  nodes: IsoBoardNode[];
  edges: IsoBoardEdge[];
  states?: Record<string, NodeState>;
  engine?: Engine;
  selected?: string | null;
  onSelect?: (id: string) => void;
  /** Accessible name of the button placed over a node. */
  actionLabel?: (node: IsoBoardNode, state?: NodeState) => string;
  isSelectable?: (id: string) => boolean;
  /** Moves the nodes apart to make room for labels on the connections. */
  spread?: number;
  className?: string;
}

const PAD = { x: UNIT * 1.9, top: UNIT * 2.1, bottom: UNIT * 1.2 };

export function IsoBoard({ title, nodes: placed, edges, spread = 1, states, engine, selected, onSelect, actionLabel, isSelectable, className }: Props) {
  const nodes = useMemo(() => (spread === 1 ? placed : placed.map((n) => ({ ...n, x: n.x * spread, y: n.y * spread }))), [placed, spread]);
  const layout = useMemo(() => {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const points = nodes.map((n) => project(n.x, n.y));
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    const view = { x: Math.min(...xs) - PAD.x, y: Math.min(...ys) - PAD.top, w: 0, h: 0 };
    view.w = Math.max(...xs) + PAD.x - view.x;
    view.h = Math.max(...ys) + PAD.bottom - view.y;
    const routes = new Map<string, Point[]>();
    for (const e of edges) routes.set(`${e.from}>${e.to}`, route(byId.get(e.from)!, byId.get(e.to)!));
    const gx = nodes.map((n) => n.x);
    const gy = nodes.map((n) => n.y);
    const grid = { x0: Math.floor(Math.min(...gx)) - 2, x1: Math.ceil(Math.max(...gx)) + 2, y0: Math.floor(Math.min(...gy)) - 2, y1: Math.ceil(Math.max(...gy)) + 2 };
    const at = ([x, y]: Point): CSSProperties => ({ left: `${((x - view.x) / view.w) * 100}%`, top: `${((y - view.y) / view.h) * 100}%` });
    return { view, routes, grid, at, ordered: [...nodes].sort((a, b) => a.x + a.y - b.x - b.y) };
  }, [nodes, edges]);
  const { view, routes, grid, at, ordered } = layout;

  return (
    <div className={cn('relative w-full', className)} style={{ aspectRatio: 'var(--aspect)', '--aspect': (view.w / view.h).toFixed(4) } as CSSProperties} role="group" aria-label={title}>
      <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <path d={gridPath(grid)} stroke="var(--grid)" strokeWidth={0.7} fill="none" />
        {edges.map((e) => {
          const points = routes.get(`${e.from}>${e.to}`)!;
          return (
            <path
              key={`${e.from}>${e.to}`}
              d={toPath(points.map(([x, y]) => project(x, y)), false)}
              fill="none"
              stroke={`var(--${e.kind})`}
              strokeOpacity={0.62}
              strokeWidth={1.6}
              strokeLinejoin="round"
              strokeDasharray={e.kind === 'event' ? '5 4' : e.kind === 'failure' ? '2 4' : undefined}
            />
          );
        })}
        {engine && <TokenLayer engine={engine} routes={routes} />}
        {ordered.map((n) => (
          <IsoNode key={n.id} kind={n.kind} x={n.x} y={n.y} status={states?.[n.id]?.status} queue={states?.[n.id]?.queue} selected={selected === n.id} />
        ))}
      </svg>

      {edges.map(
        (e) =>
          e.label && (
            <span
              key={`${e.from}>${e.to}`}
              style={at(project(...along(routes.get(`${e.from}>${e.to}`)!, 0.5)))}
              className="pointer-events-none absolute -translate-1/2 rounded-sm bg-background/85 px-1.5 text-xs whitespace-nowrap text-muted-foreground max-sm:hidden"
            >
              {e.label}
            </span>
          ),
      )}

      {ordered.map((n) => {
        const state = states?.[n.id];
        const [px, base] = project(n.x, n.y);
        const queueHeight = state?.queue ? Math.floor((state.queue - 1) / 10) * 0.24 * UNIT : 0;
        const py = base - silhouetteTop(n.kind) - queueHeight - 3;
        const label = (
          <span className={cn('block rounded-sm bg-background/80 px-1.5 py-px leading-tight', state?.status === 'down' && 'text-failure')}>
            {n.label}
            {state?.note && <span className="tabular ml-1.5 text-muted-foreground">{state.note}</span>}
          </span>
        );
        const labelClass = 'absolute -translate-x-1/2 -translate-y-full text-center text-[0.6875rem] font-medium sm:text-[0.8125rem]';
        if (!onSelect || isSelectable?.(n.id) === false)
          return (
            <span key={n.id} style={at([px, py])} className={cn(labelClass, 'pointer-events-none max-w-28 sm:max-w-none')}>
              {label}
            </span>
          );
        return (
          <button
            key={n.id}
            type="button"
            style={at([px, py])}
            className={cn(
              labelClass,
              'cursor-pointer outline-offset-2 transition-colors hover:text-request max-w-28 max-sm:pt-2.5 sm:max-w-none',
              // The hit area extends below the label, over the drawn component.
              "after:absolute after:top-0 after:left-1/2 after:h-24 after:w-20 after:-translate-x-1/2 after:content-[''] max-sm:after:h-16 max-sm:after:w-14",
            )}
            aria-label={actionLabel?.(n, state)}
            aria-pressed={selected === undefined ? undefined : selected === n.id}
            onClick={() => onSelect(n.id)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function gridPath({ x0, x1, y0, y1 }: { x0: number; x1: number; y0: number; y1: number }) {
  const lines: string[] = [];
  for (let x = x0; x <= x1; x++) lines.push(toPath([project(x, y0), project(x, y1)], false));
  for (let y = y0; y <= y1; y++) lines.push(toPath([project(x0, y), project(x1, y)], false));
  return lines.join('');
}

/** Moves the tokens without React: rendering the tree sixty times a second is what a slow phone would notice first. */
function TokenLayer({ engine, routes }: { engine: Engine; routes: Map<string, Point[]> }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const layer = ref.current!;
    const shapes = new Map<number, SVGGElement>();
    let frame = requestAnimationFrame(function draw() {
      for (const [id, shape] of shapes)
        if (!engine.tokens.has(id)) {
          shape.remove();
          shapes.delete(id);
        }
      for (const token of engine.tokens.values()) {
        const forward = routes.get(`${token.from}>${token.to}`);
        const points = forward ?? routes.get(`${token.to}>${token.from}`);
        if (!points) continue;
        let shape = shapes.get(token.id);
        if (!shape) {
          shape = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          shape.setAttribute('fill', `var(--${token.kind})`);
          shape.innerHTML = '<ellipse rx="13" ry="7.5" opacity="0.22"/><path d="M0-5.5 9 0 0 5.5-9 0Z"/>';
          layer.append(shape);
          shapes.set(token.id, shape);
        }
        const progress = (engine.now - token.start) / (token.end - token.start);
        const [x, y] = project(...along(points, forward ? progress : 1 - progress), 0.08);
        shape.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      }
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      layer.replaceChildren();
    };
  }, [engine, routes]);

  return <g ref={ref} />;
}
