import type { Engine } from '../engine';
import { Simulation, type Scenario, type ScenarioText } from '../simulation';

const THRESHOLD = 3;
const OPEN_FOR = 5000;
const TIMEOUT = 1800;

type State = 'closed' | 'open' | 'halfOpen';

class CircuitBreaker extends Simulation {
  private state: State = 'closed';
  private enabled = true;
  private traffic = false;
  private failures = 0;
  private served = 0;
  private fallbacks = 0;
  private providerCalls = 0;
  private lastLatency = 0;
  private requests = 0;
  private trialRunning = false;

  constructor(engine: Engine, text: ScenarioText) {
    super(engine, text, ['client', 'service', 'breaker', 'provider', 'fallback']);
    this.sync();
    const loop = () => {
      if (this.traffic) this.send();
      engine.after(900, loop);
    };
    engine.after(900, loop);
  }

  press(control: string) {
    if (control === 'send') this.send();
  }

  set(control: string, value: number | boolean) {
    if (control === 'failing') this.nodes.provider!.status = value ? 'down' : 'ok';
    if (control === 'traffic') this.traffic = Boolean(value);
    if (control === 'enabled') {
      this.enabled = Boolean(value);
      this.state = 'closed';
      this.failures = 0;
      this.sync();
    }
  }

  metrics(): [string, string][] {
    const label = this.text.metrics[this.state] ?? this.state;
    return [
      ['state', this.enabled ? label : '–'],
      ['latency', this.lastLatency ? `${this.lastLatency} ms` : '–'],
      ['provider', String(this.providerCalls)],
      ['served', String(this.served)],
      ['fallbacks', String(this.fallbacks)],
    ];
  }

  private send() {
    const { engine } = this;
    const request = ++this.requests;
    const trace = this.startTrace();
    const total = this.span(trace, 'service');
    const respond = (ok: boolean) =>
      engine.travel('service', 'client', ok ? 'request' : 'failure', 300, () => {
        total.end = engine.now;
        total.failed = !ok;
        this.lastLatency = Math.round(total.end - total.start);
      });
    const useFallback = () => {
      const span = this.span(trace, 'fallback');
      engine.travel('breaker', 'fallback', 'data', 260, () => {
        span.end = engine.now;
        this.fallbacks++;
        this.log('fallback', 'info', { request });
        engine.travel('fallback', 'service', 'data', 260, () => respond(true));
      });
    };

    engine.travel('client', 'service', 'request', 320, () =>
      engine.travel('service', 'breaker', 'request', 220, () => {
        const blocked = this.enabled && (this.state === 'open' || (this.state === 'halfOpen' && this.trialRunning));
        if (blocked) return useFallback();
        if (this.state === 'halfOpen') this.trialRunning = true;

        this.providerCalls++;
        const call = this.span(trace, 'provider');
        engine.travel('breaker', 'provider', 'request', 360, () => {
          const failing = this.nodes.provider!.status === 'down';
          engine.after(failing ? TIMEOUT : 180, () => {
            call.end = engine.now;
            call.failed = failing;
            if (!failing) {
              this.succeed();
              this.served++;
              engine.travel('provider', 'breaker', 'request', 300, () =>
                engine.travel('breaker', 'service', 'request', 200, () => respond(true)),
              );
              return;
            }
            this.fail();
            if (this.enabled) useFallback();
            else {
              this.log('timeout', 'bad', { request, seconds: TIMEOUT / 1000 });
              respond(false);
            }
          });
        });
      }),
    );
  }

  private succeed() {
    this.failures = 0;
    if (this.state !== 'closed') {
      this.log('closed', 'good');
      this.state = 'closed';
    }
    this.trialRunning = false;
    this.sync();
  }

  private fail() {
    if (!this.enabled) return;
    this.failures++;
    this.trialRunning = false;
    if (this.state === 'halfOpen' || (this.state === 'closed' && this.failures >= THRESHOLD)) {
      this.state = 'open';
      this.log('opened', 'bad', { count: this.failures });
      this.engine.after(OPEN_FOR, () => {
        if (this.state !== 'open') return;
        this.state = 'halfOpen';
        this.log('halfOpen', 'info');
        this.sync();
      });
    }
    this.sync();
  }

  private sync() {
    const breaker = this.nodes.breaker!;
    breaker.status = !this.enabled ? 'off' : this.state === 'open' ? 'down' : this.state === 'halfOpen' ? 'warn' : 'ok';
    breaker.note = this.enabled ? this.text.metrics[this.state] : undefined;
  }
}

export const circuitBreaker: Scenario = {
  id: 'circuit-breaker',
  board: {
    nodes: [
      { id: 'client', kind: 'client', x: 0, y: 1 },
      { id: 'service', kind: 'service', x: 2.6, y: 1 },
      { id: 'breaker', kind: 'gateway', x: 5.2, y: 1 },
      { id: 'provider', kind: 'external', x: 8, y: 1 },
      { id: 'fallback', kind: 'cache', x: 5.2, y: 3.8 },
    ],
    edges: [
      { from: 'client', to: 'service', kind: 'request' },
      { from: 'service', to: 'breaker', kind: 'request' },
      { from: 'breaker', to: 'provider', kind: 'request' },
      { from: 'breaker', to: 'fallback', kind: 'data' },
      { from: 'fallback', to: 'service', kind: 'data' },
    ],
  },
  controls: [
    { id: 'send', type: 'button', primary: true },
    { id: 'traffic', type: 'switch', initial: false },
    { id: 'failing', type: 'switch', initial: false },
    { id: 'enabled', type: 'switch', initial: true },
  ],
  create: (engine, text) => new CircuitBreaker(engine, text),
};
