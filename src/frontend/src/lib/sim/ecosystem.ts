import type { Board, NodeState } from './simulation';
import { Engine } from './engine';

export const ecosystemNodes = [
  'clients', 'gateway', 'ordersA', 'ordersB', 'catalog', 'cache', 'broker', 'worker', 'database',
] as const;
export type EcosystemNode = (typeof ecosystemNodes)[number];

export const ecosystemBoard: Board = {
  nodes: [
    { id: 'clients', kind: 'client', x: 0, y: 3 },
    { id: 'gateway', kind: 'gateway', x: 2.8, y: 3 },
    { id: 'ordersA', kind: 'service', x: 5.6, y: 0.2 },
    { id: 'ordersB', kind: 'service', x: 5.6, y: 3 },
    { id: 'catalog', kind: 'service', x: 5.6, y: 6 },
    { id: 'cache', kind: 'cache', x: 8.4, y: 7.2 },
    { id: 'broker', kind: 'broker', x: 8.4, y: 0.2 },
    { id: 'worker', kind: 'worker', x: 11.2, y: 0.2 },
    { id: 'database', kind: 'database', x: 11.2, y: 4.6 },
  ],
  edges: [
    { from: 'clients', to: 'gateway', kind: 'request' },
    { from: 'gateway', to: 'ordersA', kind: 'request' },
    { from: 'gateway', to: 'ordersB', kind: 'request' },
    { from: 'gateway', to: 'catalog', kind: 'request' },
    { from: 'ordersA', to: 'broker', kind: 'event' },
    { from: 'ordersB', to: 'broker', kind: 'event' },
    { from: 'broker', to: 'worker', kind: 'event' },
    { from: 'worker', to: 'database', kind: 'data' },
    { from: 'catalog', to: 'cache', kind: 'data' },
    { from: 'catalog', to: 'database', kind: 'data' },
  ],
};

export type EcosystemStatus =
  | 'ok' | 'gateway' | 'oneReplica' | 'bothReplicas' | 'catalog' | 'cache' | 'broker' | 'worker' | 'database' | 'draining' | 'many';

const MAX_QUEUE = 24;

/** The hero model: continuous traffic through a small system in which any component can be switched off. */
export class Ecosystem {
  readonly engine = new Engine(11);
  readonly nodes: Record<EcosystemNode, NodeState>;
  queue = 0;
  processed = 0;
  refused = 0;
  private busy = false;
  private next: 'ordersA' | 'ordersB' = 'ordersA';
  private recovering = false;

  constructor() {
    this.nodes = Object.fromEntries(ecosystemNodes.map((id) => [id, { status: 'ok' }])) as Record<EcosystemNode, NodeState>;
    this.every(1050, () => this.order());
    this.every(1650, () => this.browse());
  }

  isDown(id: EcosystemNode) {
    return this.nodes[id].status === 'down';
  }

  toggle(id: EcosystemNode) {
    if (id === 'clients') return;
    this.nodes[id].status = this.isDown(id) ? 'ok' : 'down';
    this.recovering = this.queue > 2;
    this.pull();
  }

  restore() {
    for (const id of ecosystemNodes) this.nodes[id].status = 'ok';
    this.recovering = this.queue > 2;
    this.pull();
  }

  status(): EcosystemStatus {
    const down = ecosystemNodes.filter((id) => this.isDown(id));
    if (down.length === 0) return this.recovering && this.queue > 1 ? 'draining' : 'ok';
    if (down.length === 2 && down.includes('ordersA') && down.includes('ordersB')) return 'bothReplicas';
    if (down.length > 1) return 'many';
    const only = down[0]!;
    if (only === 'ordersA' || only === 'ordersB') return 'oneReplica';
    return only as EcosystemStatus;
  }

  private every(ms: number, run: () => void) {
    const loop = () => {
      run();
      this.engine.after(ms, loop);
    };
    this.engine.after(ms / 2, loop);
  }

  private order() {
    const { engine } = this;
    engine.travel('clients', 'gateway', 'request', 620, () => {
      if (this.isDown('gateway')) return this.refuse('gateway', 'clients');
      const replica = this.pickReplica();
      if (!replica) return this.refuse('gateway', 'clients');
      engine.travel('gateway', replica, 'request', 720, () => {
        if (this.isDown(replica)) return this.refuse(replica, 'gateway');
        engine.after(140, () => {
          if (this.isDown('broker') || this.queue >= MAX_QUEUE) return this.refuse(replica, 'gateway');
          engine.travel(replica, 'broker', 'event', 620, () => {
            if (this.isDown('broker')) return;
            this.queue++;
            this.sync();
            this.pull();
          });
        });
      });
    });
  }

  private browse() {
    const { engine } = this;
    engine.travel('clients', 'gateway', 'request', 620, () => {
      if (this.isDown('gateway')) return this.refuse('gateway', 'clients');
      if (this.isDown('catalog')) return this.refuse('gateway', 'clients');
      engine.travel('gateway', 'catalog', 'request', 720, () => {
        if (this.isDown('catalog')) return;
        const useCache = !this.isDown('cache') && engine.chance(0.75);
        const source = useCache ? 'cache' : 'database';
        engine.travel('catalog', source, 'data', useCache ? 420 : 900, () => {
          if (this.isDown(source)) return this.refuse(source, 'catalog');
          engine.travel(source, 'catalog', 'data', useCache ? 420 : 900, () => {});
        });
      });
    });
  }

  private pickReplica() {
    const other = this.next === 'ordersA' ? 'ordersB' : 'ordersA';
    const choice = !this.isDown(this.next) ? this.next : !this.isDown(other) ? other : null;
    this.next = other;
    return choice;
  }

  private refuse(from: EcosystemNode, to: EcosystemNode) {
    this.refused++;
    this.engine.travel(from, to, 'failure', 520, () => {});
  }

  private pull() {
    if (this.busy || this.queue === 0 || this.isDown('broker') || this.isDown('worker') || this.isDown('database')) return;
    this.busy = true;
    this.queue--;
    this.sync();
    const { engine } = this;
    const release = (done: boolean) => {
      if (done) this.processed++;
      else this.queue++;
      this.busy = false;
      if (this.queue === 0) this.recovering = false;
      this.sync();
      this.pull();
    };
    engine.travel('broker', 'worker', 'event', 420, () => {
      if (this.isDown('worker')) return release(false);
      engine.after(110, () => {
        if (this.isDown('worker') || this.isDown('database')) return release(false);
        this.engine.travel('worker', 'database', 'data', 480, () => this.sync());
        // The next message may be picked up while the write is on its way.
        engine.after(120, () => release(true));
      });
    });
  }

  private sync() {
    this.nodes.broker.queue = this.queue;
  }
}
