import type { Engine } from '../engine';
import { Simulation, type Scenario, type ScenarioText } from '../simulation';

class CacheAside extends Simulation {
  private entries_ = new Map<string, { version: number; expires: number }>();
  private version: Record<string, number> = { A: 1, B: 1 };
  private ttl = 10;
  private hits = 0;
  private misses = 0;
  private stale = 0;
  private lastLatency = 0;

  constructor(engine: Engine, text: ScenarioText) {
    super(engine, text, ['client', 'service', 'cache', 'database']);
    const sweep = () => {
      for (const [key, entry] of this.entries_) if (entry.expires <= engine.now) this.evict(key);
      engine.after(250, sweep);
    };
    engine.after(250, sweep);
  }

  press(control: string) {
    if (control === 'readA') this.read('A');
    if (control === 'readB') this.read('B');
    if (control === 'update') this.update('A');
    if (control === 'updateInvalidate') this.update('A', true);
  }

  set(control: string, value: number | boolean) {
    if (control === 'ttl') this.ttl = Number(value);
    if (control === 'offline') {
      this.nodes.cache!.status = value ? 'down' : 'ok';
      if (value) this.entries_.clear();
      this.sync();
    }
  }

  metrics(): [string, string][] {
    const total = this.hits + this.misses;
    return [
      ['ratio', total ? `${Math.round((this.hits / total) * 100)}%` : '–'],
      ['latency', this.lastLatency ? `${this.lastLatency} ms` : '–'],
      ['hits', String(this.hits)],
      ['misses', String(this.misses)],
      ['stale', String(this.stale)],
    ];
  }

  private read(key: string) {
    const { engine } = this;
    const trace = this.startTrace();
    const total = this.span(trace, 'service');
    const respond = () =>
      engine.travel('service', 'client', 'request', 280, () => {
        total.end = engine.now;
        this.lastLatency = Math.round(total.end - total.start);
      });
    const fromDatabase = () => {
      this.misses++;
      const query = this.span(trace, 'database');
      engine.travel('service', 'database', 'data', 420, () =>
        engine.after(500, () => {
          const version = this.version[key] ?? 1;
          engine.travel('database', 'service', 'data', 420, () => {
            query.end = engine.now;
            respond();
            if (this.nodes.cache!.status === 'down') return this.log('bypass', 'info', { product: key });
            this.log('miss', 'info', { product: key });
            const fill = this.span(trace, 'cache', { background: true });
            engine.travel('service', 'cache', 'data', 260, () => {
              fill.end = engine.now;
              this.entries_.set(key, { version, expires: engine.now + this.ttl * 1000 });
              this.sync();
            });
          });
        }),
      );
    };

    engine.travel('client', 'service', 'request', 320, () => {
      if (this.nodes.cache!.status === 'down') return fromDatabase();
      const lookup = this.span(trace, 'cache');
      engine.travel('service', 'cache', 'request', 200, () => {
        const entry = this.entries_.get(key);
        engine.travel('cache', 'service', entry ? 'data' : 'request', 200, () => {
          lookup.end = engine.now;
          if (!entry) return fromDatabase();
          this.hits++;
          const outdated = entry.version !== this.version[key];
          if (outdated) this.stale++;
          this.log(outdated ? 'stale' : 'hit', outdated ? 'bad' : 'good', { product: key });
          respond();
        });
      });
    });
  }

  private update(key: string, invalidate = false) {
    const { engine } = this;
    engine.travel('client', 'service', 'request', 320, () =>
      engine.travel('service', 'database', 'data', 420, () => {
        this.version[key] = (this.version[key] ?? 1) + 1;
        this.log(invalidate ? 'invalidated' : 'updated', 'info', { product: key });
        if (invalidate && this.nodes.cache!.status !== 'down') engine.travel('service', 'cache', 'event', 240, () => this.evict(key));
      }),
    );
  }

  private evict(key: string) {
    if (!this.entries_.delete(key)) return;
    this.log('evicted', 'info', { product: key });
    this.sync();
  }

  private sync() {
    this.nodes.cache!.note = [...this.entries_.keys()].sort().join(' ') || undefined;
  }
}

export const cacheAside: Scenario = {
  id: 'cache-aside',
  board: {
    nodes: [
      { id: 'client', kind: 'client', x: 0, y: 1.4 },
      { id: 'service', kind: 'service', x: 3, y: 1.4 },
      { id: 'cache', kind: 'cache', x: 3, y: 4.2 },
      { id: 'database', kind: 'database', x: 6.6, y: 1.4 },
    ],
    edges: [
      { from: 'client', to: 'service', kind: 'request' },
      { from: 'service', to: 'cache', kind: 'data' },
      { from: 'service', to: 'database', kind: 'data' },
    ],
  },
  controls: [
    { id: 'readA', type: 'button', primary: true },
    { id: 'readB', type: 'button' },
    { id: 'update', type: 'button' },
    { id: 'updateInvalidate', type: 'button' },
    { id: 'ttl', type: 'slider', initial: 10, min: 2, max: 30, step: 1, unit: 's' },
    { id: 'offline', type: 'switch', initial: false },
  ],
  create: (engine, text) => new CacheAside(engine, text),
};
