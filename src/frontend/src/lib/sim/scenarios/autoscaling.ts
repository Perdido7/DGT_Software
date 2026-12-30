import type { Engine } from '../engine';
import { Simulation, type Scenario, type ScenarioText, type Trace } from '../simulation';

const MAX_REPLICAS = 4;
const TARGET = 3;
const COLD_START = 2200;
const COOLDOWN = 5000;

interface Replica {
  state: 'off' | 'starting' | 'ready';
  active: number;
}
interface Request {
  arrived: number;
  trace: Trace;
}

class Autoscaling extends Simulation {
  private replicas: Replica[] = Array.from({ length: MAX_REPLICAS }, () => ({ state: 'off', active: 0 }));
  private waiting: Request[] = [];
  private rate = 0;
  private min = 0;
  private lastBusy = 0;
  private latencies: number[] = [];
  private carry = 0;

  constructor(engine: Engine, text: ScenarioText) {
    super(engine, text, ['client', 'ingress', 'r0', 'r1', 'r2', 'r3', 'storage']);
    this.sync();
    const tick = () => {
      this.carry += this.rate / 4;
      while (this.carry >= 1) {
        this.carry--;
        this.send();
      }
      this.scale();
      engine.after(250, tick);
    };
    engine.after(250, tick);
  }

  press(control: string) {
    if (control === 'send') this.send();
  }

  set(control: string, value: number | boolean) {
    if (control === 'rate') this.rate = Number(value);
    if (control === 'warm') {
      this.min = value ? 1 : 0;
      this.scale();
    }
  }

  metrics(): [string, string][] {
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? sorted.at(-1);
    const last = this.latencies.at(-1);
    return [
      ['replicas', `${this.count('ready')} / ${MAX_REPLICAS}`],
      ['starting', String(this.count('starting'))],
      ['waiting', String(this.waiting.length)],
      ['last', last ? `${last} ms` : '–'],
      ['p95', p95 ? `${p95} ms` : '–'],
    ];
  }

  private count(state: Replica['state']) {
    return this.replicas.filter((r) => r.state === state).length;
  }

  private send() {
    const trace = this.startTrace();
    const request = { arrived: this.engine.now, trace };
    this.engine.travel('client', 'ingress', 'request', 300, () => {
      this.waiting.push(request);
      this.scale();
      this.dispatch();
    });
  }

  private dispatch() {
    const { engine } = this;
    while (this.waiting.length > 0) {
      const index = this.replicas.reduce(
        (best, r, i) => (r.state === 'ready' && r.active < TARGET && (best < 0 || r.active < this.replicas[best]!.active) ? i : best),
        -1,
      );
      if (index < 0) break;
      const replica = this.replicas[index]!;
      const { arrived, trace } = this.waiting.shift()!;
      replica.active++;
      this.span(trace, 'ingress', { start: arrived });
      const node = `r${index}`;
      const work = this.span(trace, node);
      engine.travel('ingress', node, 'request', 280, () =>
        engine.after(420, () => {
          const write = this.span(trace, 'storage');
          engine.travel(node, 'storage', 'data', 260, () => {
            write.end = work.end = engine.now;
            replica.active--;
            this.latencies.push(Math.round(engine.now - arrived));
            if (this.latencies.length > 40) this.latencies.shift();
            this.sync();
            this.dispatch();
          });
        }),
      );
    }
    this.sync();
  }

  private scale() {
    const load = this.waiting.length + this.replicas.reduce((sum, r) => sum + r.active, 0);
    if (load > 0) this.lastBusy = this.engine.now;
    const running = MAX_REPLICAS - this.count('off');
    const desired = Math.min(MAX_REPLICAS, Math.max(this.min, Math.ceil(load / TARGET)));

    if (desired > running) {
      const next = this.replicas.find((r) => r.state === 'off')!;
      next.state = 'starting';
      this.log(running === 0 ? 'cold' : 'out', running === 0 ? 'bad' : 'info', { replicas: running + 1 });
      this.engine.after(COLD_START, () => {
        next.state = 'ready';
        this.dispatch();
      });
    } else if (desired < this.count('ready') && this.engine.now - this.lastBusy > (desired === 0 ? COOLDOWN : 0)) {
      const idle = this.replicas.findLast((r) => r.state === 'ready' && r.active === 0);
      if (idle && this.engine.now - this.lastScaleIn > 1500) {
        idle.state = 'off';
        this.lastScaleIn = this.engine.now;
        const left = this.count('ready');
        this.log(left === 0 ? 'zero' : 'in', 'info', { replicas: left });
      }
    }
    this.sync();
  }
  private lastScaleIn = 0;

  private sync() {
    this.replicas.forEach((r, i) => {
      const node = this.nodes[`r${i}`]!;
      node.status = r.state === 'off' ? 'off' : r.state === 'starting' ? 'warn' : 'ok';
      node.note = r.state === 'ready' ? `${r.active}/${TARGET}` : undefined;
    });
    this.nodes.ingress!.queue = this.waiting.length;
  }
}

export const autoscaling: Scenario = {
  id: 'autoscaling',
  board: {
    nodes: [
      { id: 'client', kind: 'client', x: 0, y: 2.6 },
      { id: 'ingress', kind: 'gateway', x: 2.6, y: 2.6 },
      { id: 'r0', kind: 'service', x: 5.6, y: -0.2 },
      { id: 'r1', kind: 'service', x: 5.6, y: 1.7 },
      { id: 'r2', kind: 'service', x: 5.6, y: 3.6 },
      { id: 'r3', kind: 'service', x: 5.6, y: 5.5 },
      { id: 'storage', kind: 'database', x: 8.8, y: 2.6 },
    ],
    edges: [
      { from: 'client', to: 'ingress', kind: 'request' },
      ...['r0', 'r1', 'r2', 'r3'].flatMap((r) => [
        { from: 'ingress', to: r, kind: 'request' as const },
        { from: r, to: 'storage', kind: 'data' as const },
      ]),
    ],
  },
  controls: [
    { id: 'send', type: 'button', primary: true },
    { id: 'rate', type: 'slider', initial: 0, min: 0, max: 14, step: 1, unit: '/s' },
    { id: 'warm', type: 'switch', initial: false },
  ],
  create: (engine, text) => new Autoscaling(engine, text),
};
