import { describe, expect, it } from 'vitest';
import { playground } from '@portfolio/content/playground/en';
import { playground as playgroundPl } from '@portfolio/content/playground/pl';

import { Engine } from '../engine';
import { Ecosystem } from '../ecosystem';
import type { Simulation } from '../simulation';
import { scenarios } from '.';

function start(id: string) {
  const engine = new Engine(3);
  const sim = scenarios.find((s) => s.id === id)!.create(engine, playground[id]!);
  const metric = (name: string) => new Map(sim.metrics()).get(name);
  return { engine, sim, metric };
}
const log = (sim: Simulation) => sim.entries.map((e) => e.text).join('\n');

describe('engine', () => {
  it('runs events in time order and only up to the requested moment', () => {
    const engine = new Engine();
    const seen: string[] = [];
    engine.after(200, () => seen.push('late'));
    engine.after(100, () => {
      seen.push('early');
      engine.after(50, () => seen.push('nested'));
    });
    engine.advance(160);
    expect(seen).toEqual(['early', 'nested']);
    engine.advance(40);
    expect(seen).toEqual(['early', 'nested', 'late']);
  });

  it('gives the same random sequence for the same seed', () => {
    const draw = (seed: number) => {
      const engine = new Engine(seed);
      return [engine.random(), engine.random(), engine.random()];
    };
    expect(draw(5)).toEqual(draw(5));
    expect(draw(5)).not.toEqual(draw(6));
  });
});

describe('every scenario', () => {
  it.each(scenarios.map((s) => [s.id, s] as const))('%s has text in both languages for everything it shows', (id, scenario) => {
    for (const text of [playground[id]!, playgroundPl[id]!]) {
      for (const node of scenario.board.nodes) expect(text.nodes[node.id], node.id).toBeDefined();
      for (const control of scenario.controls) expect(text.controls[control.id], control.id).toBeTruthy();
      for (const [metric] of scenario.create(new Engine(), text).metrics()) expect(text.metrics[metric], metric).toBeTruthy();
    }
  });

  it.each(scenarios.map((s) => [s.id, s] as const))('%s only connects nodes that exist', (_, scenario) => {
    const ids = scenario.board.nodes.map((n) => n.id);
    for (const edge of scenario.board.edges) expect(ids).toEqual(expect.arrayContaining([edge.from, edge.to]));
  });
});

describe('event-driven', () => {
  it('answers the customer even when the worker is off, and catches up later', () => {
    const { engine, sim, metric } = start('event-driven');
    sim.set('offline', true);
    sim.press('burst');
    engine.advance(6000);
    expect(metric('waiting')).toBe('5');
    expect(metric('processed')).toBe('0');
    expect(metric('response')).toBe('1560 ms');

    sim.set('offline', false);
    engine.advance(15000);
    expect(metric('waiting')).toBe('0');
    expect(metric('processed')).toBe('5');
  });

  it('moves a message to the dead-letter queue after three attempts and can replay it', () => {
    const { engine, sim, metric } = start('event-driven');
    sim.set('failure', 100);
    sim.press('send');
    engine.advance(12000);
    expect(metric('dead')).toBe('1');
    expect(metric('retries')).toBe('2');

    sim.set('failure', 0);
    sim.press('replay');
    engine.advance(5000);
    expect(metric('dead')).toBe('0');
    expect(metric('processed')).toBe('1');
  });
});

describe('circuit-breaker', () => {
  const requests = (count: number, engine: Engine, sim: Simulation) => {
    for (let i = 0; i < count; i++) {
      sim.press('send');
      engine.advance(4000);
    }
  };

  it('opens after three failures, stops calling the provider and answers from the fallback', () => {
    const { engine, sim, metric } = start('circuit-breaker');
    sim.set('failing', true);
    requests(3, engine, sim);
    expect(metric('provider')).toBe('3');
    sim.press('send');
    engine.advance(600);
    expect(metric('state')).toBe(playground['circuit-breaker']!.metrics.open);
    expect(metric('provider')).toBe('3');
  });

  it('closes again after a successful trial call', () => {
    const { engine, sim, metric } = start('circuit-breaker');
    sim.set('failing', true);
    requests(3, engine, sim);
    sim.set('failing', false);
    engine.advance(6000);
    expect(metric('state')).toBe(playground['circuit-breaker']!.metrics.halfOpen);
    requests(1, engine, sim);
    expect(metric('state')).toBe(playground['circuit-breaker']!.metrics.closed);
  });

  it('lets every request wait for the timeout when it is switched off', () => {
    const { engine, sim, metric } = start('circuit-breaker');
    sim.set('enabled', false);
    sim.set('failing', true);
    requests(5, engine, sim);
    expect(metric('provider')).toBe('5');
    expect(metric('fallbacks')).toBe('0');
    expect(Number.parseInt(metric('latency')!)).toBeGreaterThan(1800);
  });
});

describe('cache-aside', () => {
  it('misses once, then hits, then serves a stale value until it is invalidated', () => {
    const { engine, sim, metric } = start('cache-aside');
    const step = (control: string) => {
      sim.press(control);
      engine.advance(2600);
    };
    sim.set('ttl', 30);
    step('readA');
    step('readA');
    expect([metric('misses'), metric('hits'), metric('stale')]).toEqual(['1', '1', '0']);
    step('update');
    step('readA');
    expect(metric('stale')).toBe('1');
    step('updateInvalidate');
    step('readA');
    expect([metric('misses'), metric('stale')]).toEqual(['2', '1']);
  });
});

describe('autoscaling', () => {
  it('starts from zero with a cold start and returns to zero', () => {
    const { engine, sim, metric } = start('autoscaling');
    expect(metric('replicas')).toBe('0 / 4');
    sim.press('send');
    engine.advance(4000);
    expect(metric('replicas')).toBe('1 / 4');
    expect(Number.parseInt(metric('last')!)).toBeGreaterThan(2200);
    engine.advance(10000);
    expect(metric('replicas')).toBe('0 / 4');
  });

  it('answers quickly when one replica stays warm', () => {
    const { engine, sim, metric } = start('autoscaling');
    sim.set('warm', true);
    engine.advance(20000);
    sim.press('send');
    engine.advance(3000);
    expect(Number.parseInt(metric('last')!)).toBeLessThan(1500);
  });

  it('adds replicas under load, up to the limit', () => {
    const { engine, sim, metric } = start('autoscaling');
    sim.set('rate', 14);
    engine.advance(15000);
    expect(metric('replicas')).toBe('4 / 4');
  });
});

describe('gateway-routing', () => {
  it('rejects anonymous requests and requests over the limit', () => {
    const { engine, sim, metric } = start('gateway-routing');
    sim.press('anonymous');
    engine.advance(2000);
    expect(metric('rejected')).toBe('1');
    sim.press('burst');
    engine.advance(3000);
    expect(metric('rejected')).toBe('5');
  });

  it('rolls the canary back after three failures', () => {
    const { engine, sim, metric } = start('gateway-routing');
    sim.set('canary', 100);
    sim.set('broken', true);
    for (let i = 0; i < 4; i++) {
      sim.press('orders');
      engine.advance(2000);
    }
    expect(metric('errors')).toBe('3');
    expect(metric('weight')).toBe('0%');
    expect(metric('v1')).toBe('1');
    expect(log(sim)).toContain('v1');
  });
});

describe('hero model', () => {
  it('queues events while the worker is down and drains them afterwards', () => {
    const model = new Ecosystem();
    model.toggle('worker');
    model.engine.advance(12000);
    expect(model.status()).toBe('worker');
    expect(model.queue).toBeGreaterThan(5);
    model.restore();
    expect(model.status()).toBe('draining');
    model.engine.advance(20000);
    expect(model.queue).toBeLessThan(3);
    expect(model.status()).toBe('ok');
  });

  it('keeps taking orders with one replica and refuses them with none', () => {
    const model = new Ecosystem();
    model.toggle('ordersA');
    model.engine.advance(10000);
    const before = model.processed;
    expect(before).toBeGreaterThan(3);
    model.toggle('ordersB');
    model.engine.advance(3000);
    const { processed, refused } = model;
    model.engine.advance(6000);
    expect(model.processed - processed).toBeLessThanOrEqual(1);
    expect(model.refused).toBeGreaterThan(refused);
  });

  it('never grows without a limit', () => {
    const model = new Ecosystem();
    model.toggle('worker');
    model.engine.advance(300_000);
    expect(model.queue).toBeLessThanOrEqual(26);
    expect(model.engine.tokens.size).toBeLessThan(20);
  });
});
