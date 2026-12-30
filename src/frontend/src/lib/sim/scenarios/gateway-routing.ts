import type { Engine } from '../engine';
import { Simulation, type Scenario, type ScenarioText } from '../simulation';

const LIMIT = 6;
const WINDOW = 5000;
const ROLLBACK_AFTER = 3;

class GatewayRouting extends Simulation {
  private canary = 10;
  private accepted: number[] = [];
  private counts = { v1: 0, v2: 0, rejected: 0, errors: 0 };
  private consecutiveErrors = 0;
  private rolledBack = false;

  constructor(engine: Engine, text: ScenarioText) {
    super(engine, text, ['client', 'gateway', 'v1', 'v2', 'catalog']);
    this.sync();
  }

  press(control: string) {
    if (control === 'orders') this.route('orders');
    if (control === 'catalog') this.route('catalog');
    if (control === 'anonymous') this.route('orders', false);
    if (control === 'burst') for (let i = 0; i < 10; i++) this.engine.after(i * 110, () => this.route('orders'));
  }

  set(control: string, value: number | boolean) {
    if (control === 'canary') {
      this.canary = Number(value);
      this.rolledBack = false;
      this.consecutiveErrors = 0;
    }
    if (control === 'broken') this.nodes.v2!.status = value ? 'down' : 'ok';
    this.sync();
  }

  metrics(): [string, string][] {
    return [
      ['v1', String(this.counts.v1)],
      ['v2', String(this.counts.v2)],
      ['errors', String(this.counts.errors)],
      ['rejected', String(this.counts.rejected)],
      ['weight', `${this.rolledBack ? 0 : this.canary}%`],
    ];
  }

  private route(path: 'orders' | 'catalog', authenticated = true) {
    const { engine } = this;
    const trace = this.startTrace();
    const gateway = this.span(trace, 'gateway');
    const reject = (key: string) => {
      gateway.failed = true;
      this.counts.rejected++;
      this.log(key, 'bad');
      engine.travel('gateway', 'client', 'failure', 280, () => (gateway.end = engine.now));
    };

    engine.travel('client', 'gateway', 'request', 360, () => {
      if (!authenticated) return reject('unauthorized');
      this.accepted = this.accepted.filter((t) => t > engine.now - WINDOW);
      if (this.accepted.length >= LIMIT) return reject('limited');
      this.accepted.push(engine.now);

      const useCanary = path === 'orders' && !this.rolledBack && engine.chance(this.canary / 100);
      const target = path === 'catalog' ? 'catalog' : useCanary ? 'v2' : 'v1';
      const call = this.span(trace, target);
      engine.travel('gateway', target, 'request', 380, () =>
        engine.after(160, () => {
          const failed = this.nodes[target]!.status === 'down';
          call.failed = failed;
          engine.travel(target, 'gateway', failed ? 'failure' : 'request', 320, () => {
            call.end = engine.now;
            if (target !== 'catalog') this.counts[target as 'v1' | 'v2']++;
            this.judge(target, failed);
            engine.travel('gateway', 'client', failed ? 'failure' : 'request', 280, () => (gateway.end = engine.now));
          });
        }),
      );
    });
  }

  private judge(target: string, failed: boolean) {
    if (!failed) {
      if (target === 'v2') this.consecutiveErrors = 0;
      this.log(target === 'catalog' ? 'catalog' : 'orders', 'good', { version: target });
      return;
    }
    this.counts.errors++;
    this.consecutiveErrors++;
    this.log('failed', 'bad', { version: target });
    if (this.consecutiveErrors >= ROLLBACK_AFTER && !this.rolledBack) {
      this.rolledBack = true;
      this.log('rollback', 'info', { count: ROLLBACK_AFTER });
      this.sync();
    }
  }

  private sync() {
    this.nodes.v2!.note = `${this.rolledBack ? 0 : this.canary}%`;
    this.nodes.v1!.note = `${100 - (this.rolledBack ? 0 : this.canary)}%`;
  }
}

export const gatewayRouting: Scenario = {
  id: 'gateway-routing',
  board: {
    nodes: [
      { id: 'client', kind: 'client', x: 0, y: 2 },
      { id: 'gateway', kind: 'gateway', x: 3, y: 2 },
      { id: 'v1', kind: 'service', x: 6.6, y: -0.4 },
      { id: 'v2', kind: 'service', x: 6.6, y: 2 },
      { id: 'catalog', kind: 'service', x: 6.6, y: 4.4 },
    ],
    edges: [
      { from: 'client', to: 'gateway', kind: 'request' },
      { from: 'gateway', to: 'v1', kind: 'request' },
      { from: 'gateway', to: 'v2', kind: 'request' },
      { from: 'gateway', to: 'catalog', kind: 'request' },
    ],
  },
  controls: [
    { id: 'orders', type: 'button', primary: true },
    { id: 'catalog', type: 'button' },
    { id: 'anonymous', type: 'button' },
    { id: 'burst', type: 'button' },
    { id: 'canary', type: 'slider', initial: 10, min: 0, max: 100, step: 10, unit: '%' },
    { id: 'broken', type: 'switch', initial: false },
  ],
  create: (engine, text) => new GatewayRouting(engine, text),
};
