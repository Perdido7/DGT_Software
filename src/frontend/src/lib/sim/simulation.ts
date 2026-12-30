import type { EdgeKind, NodeKind } from '@portfolio/content';
import { Engine } from './engine';

export type NodeStatus = 'ok' | 'down' | 'off' | 'warn';

export interface NodeState {
  status: NodeStatus;
  /** Items waiting at the node, drawn as a stack. */
  queue?: number;
  /** Short live value next to the label. */
  note?: string;
}

export interface BoardNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
}
export interface BoardEdge {
  from: string;
  to: string;
  kind: EdgeKind;
}
export interface Board {
  nodes: BoardNode[];
  edges: BoardEdge[];
}

export interface Span {
  node: string;
  start: number;
  end: number;
  failed?: boolean;
  /** Work that continued after the caller already had its response. */
  background?: boolean;
}
export interface Trace {
  id: number;
  start: number;
  spans: Span[];
}

export type Tone = 'info' | 'good' | 'bad';
export interface LogEntry {
  id: number;
  text: string;
  tone: Tone;
}

export type Control =
  | { id: string; type: 'button'; primary?: boolean }
  | { id: string; type: 'switch'; initial: boolean }
  | { id: string; type: 'slider'; initial: number; min: number; max: number; step: number; unit: string };

export interface ScenarioText {
  name: string;
  summary: string;
  advantages: string[];
  disadvantages: string[];
  when: string;
  nodes: Record<string, { label: string; text: string }>;
  controls: Record<string, string>;
  metrics: Record<string, string>;
  log: Record<string, (...args: (string | number)[]) => string>;
}

export interface Scenario {
  id: string;
  board: Board;
  controls: Control[];
  create: (engine: Engine, text: ScenarioText) => Simulation;
}

export abstract class Simulation {
  nodes: Record<string, NodeState> = {};
  readonly entries: LogEntry[] = [];
  trace: Trace | null = null;
  #traces = 0;
  #entry = 0;

  protected readonly engine: Engine;
  protected readonly text: ScenarioText;

  constructor(engine: Engine, text: ScenarioText, nodeIds: string[]) {
    this.engine = engine;
    this.text = text;
    for (const id of nodeIds) this.nodes[id] = { status: 'ok' };
  }

  abstract press(control: string): void;
  abstract set(control: string, value: number | boolean): void;
  abstract metrics(): [id: string, value: string][];

  protected startTrace(): Trace {
    this.trace = { id: ++this.#traces, start: this.engine.now, spans: [] };
    return this.trace;
  }

  protected span(trace: Trace, node: string, extra: Partial<Span> = {}): Span {
    const span: Span = { node, start: this.engine.now, end: this.engine.now, ...extra };
    trace.spans.push(span);
    return span;
  }

  protected log(key: string, tone: Tone, ...args: (string | number)[]) {
    const format = this.text.log[key];
    this.entries.unshift({ id: ++this.#entry, text: format ? format(...args) : key, tone });
    this.entries.length = Math.min(this.entries.length, 6);
  }
}
