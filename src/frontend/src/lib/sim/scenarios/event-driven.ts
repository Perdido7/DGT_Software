import type { Engine } from '../engine';
import { Simulation, type Scenario, type ScenarioText, type Trace } from '../simulation';

const MAX_ATTEMPTS = 3;

interface Message {
  order: number;
  attempts: number;
  trace: Trace;
}

class EventDriven extends Simulation {
  private queue: Message[] = [];
  private dead: Message[] = [];
  private orders = 0;
  private processed = 0;
  private retries = 0;
  private lastResponse = 0;
  private failureRate = 0;
  private busy = false;

  constructor(engine: Engine, text: ScenarioText) {
    super(engine, text, ['client', 'gateway', 'service', 'broker', 'worker', 'database', 'dlq']);
    this.sync();
  }

  press(control: string) {
    if (control === 'send') this.send();
    if (control === 'burst') for (let i = 0; i < 5; i++) this.engine.after(i * 180, () => this.send());
    if (control === 'replay' && this.dead.length > 0) {
      this.log('replayed', 'info', { count: this.dead.length });
      for (const m of this.dead.splice(0)) this.enqueue('dlq', { ...m, attempts: 0 });
      this.sync();
    }
  }

  set(control: string, value: number | boolean) {
    if (control === 'failure') this.failureRate = Number(value) / 100;
    if (control === 'offline') {
      this.nodes.worker!.status = value ? 'down' : 'ok';
      if (!value) this.pull();
    }
  }

  metrics(): [string, string][] {
    return [
      ['response', this.lastResponse ? `${this.lastResponse} ms` : '–'],
      ['waiting', String(this.queue.length)],
      ['processed', String(this.processed)],
      ['retries', String(this.retries)],
      ['dead', String(this.dead.length)],
    ];
  }

  private send() {
    const order = ++this.orders;
    const { engine } = this;
    const trace = this.startTrace();
    const request = this.span(trace, 'gateway');
    engine.travel('client', 'gateway', 'request', 420, () => {
      engine.travel('gateway', 'service', 'request', 420, () => {
        const work = this.span(trace, 'service');
        engine.after(120, () => {
          this.enqueue('service', { order, attempts: 0, trace });
          work.end = engine.now;
          engine.travel('service', 'gateway', 'request', 300, () =>
            engine.travel('gateway', 'client', 'request', 300, () => {
              request.end = engine.now;
              this.lastResponse = Math.round(engine.now - request.start);
              this.log('accepted', 'good', { order });
            }),
          );
        });
      });
    });
  }

  private enqueue(from: string, message: Message) {
    this.engine.travel(from, 'broker', 'event', 380, () => {
      this.queue.push(message);
      this.sync();
      this.pull();
    });
  }

  private pull() {
    if (this.busy || this.nodes.worker!.status === 'down') return;
    const message = this.queue.shift();
    if (!message) return;
    this.busy = true;
    this.sync();
    const { engine } = this;
    engine.travel('broker', 'worker', 'event', 420, () => {
      const span = this.span(message.trace, 'worker', { background: true });
      engine.after(450, () => {
        message.attempts++;
        const failed = this.nodes.worker!.status === 'down' || engine.chance(this.failureRate);
        span.end = engine.now;
        if (failed) {
          span.failed = true;
          this.fail(message);
          this.release();
          return;
        }
        const write = this.span(message.trace, 'database', { background: true });
        engine.travel('worker', 'database', 'data', 380, () => {
          write.end = engine.now;
          this.processed++;
          this.log('processed', 'good', { order: message.order });
          this.release();
        });
      });
    });
  }

  private fail(message: Message) {
    if (message.attempts >= MAX_ATTEMPTS) {
      this.engine.travel('worker', 'dlq', 'failure', 420, () => {
        this.dead.push(message);
        this.log('dead', 'bad', { order: message.order, attempts: MAX_ATTEMPTS });
        this.sync();
      });
      return;
    }
    const delay = 600 * 2 ** (message.attempts - 1);
    this.retries++;
    this.log('retry', 'bad', { order: message.order, attempt: message.attempts, seconds: delay / 1000 });
    this.engine.after(delay, () => this.enqueue('worker', message));
  }

  private release() {
    this.busy = false;
    this.pull();
  }

  private sync() {
    this.nodes.broker!.queue = this.queue.length;
    this.nodes.dlq!.queue = this.dead.length;
    this.nodes.dlq!.status = this.dead.length > 0 ? 'warn' : 'ok';
  }
}

export const eventDriven: Scenario = {
  id: 'event-driven',
  board: {
    nodes: [
      { id: 'client', kind: 'client', x: 0, y: 0 },
      { id: 'gateway', kind: 'gateway', x: 2.4, y: 0 },
      { id: 'service', kind: 'service', x: 4.8, y: 0 },
      { id: 'broker', kind: 'broker', x: 4.8, y: 2.8 },
      { id: 'worker', kind: 'worker', x: 7.4, y: 2.8 },
      { id: 'database', kind: 'database', x: 9.8, y: 2.8 },
      { id: 'dlq', kind: 'broker', x: 7.4, y: 5.4 },
    ],
    edges: [
      { from: 'client', to: 'gateway', kind: 'request' },
      { from: 'gateway', to: 'service', kind: 'request' },
      { from: 'service', to: 'broker', kind: 'event' },
      { from: 'broker', to: 'worker', kind: 'event' },
      { from: 'worker', to: 'database', kind: 'data' },
      { from: 'worker', to: 'dlq', kind: 'failure' },
      { from: 'dlq', to: 'broker', kind: 'event' },
    ],
  },
  controls: [
    { id: 'send', type: 'button', primary: true },
    { id: 'burst', type: 'button' },
    { id: 'replay', type: 'button' },
    { id: 'failure', type: 'slider', initial: 0, min: 0, max: 100, step: 10, unit: '%' },
    { id: 'offline', type: 'switch', initial: false },
  ],
  create: (engine, text) => new EventDriven(engine, text),
};
