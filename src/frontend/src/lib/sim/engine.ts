import type { EdgeKind } from '@portfolio/content';

export interface Token {
  id: number;
  from: string;
  to: string;
  kind: EdgeKind;
  start: number;
  end: number;
}

interface Scheduled {
  at: number;
  seq: number;
  run: () => void;
}

/** Deterministic discrete-event engine. Time only moves through `advance`, which keeps every scenario testable. */
export class Engine {
  now = 0;
  readonly tokens = new Map<number, Token>();
  #queue: Scheduled[] = [];
  #seq = 0;
  #random: number;

  constructor(seed = 7) {
    this.#random = seed;
  }

  after(ms: number, run: () => void) {
    this.#queue.push({ at: this.now + ms, seq: this.#seq++, run });
  }

  /** Moves a token along an edge and calls `arrive` when it gets there. */
  travel(from: string, to: string, kind: EdgeKind, ms: number, arrive: () => void) {
    const id = this.#seq++;
    this.tokens.set(id, { id, from, to, kind, start: this.now, end: this.now + ms });
    this.after(ms, () => {
      this.tokens.delete(id);
      arrive();
    });
  }

  advance(ms: number) {
    const until = this.now + ms;
    for (;;) {
      let next = -1;
      for (let i = 0; i < this.#queue.length; i++) {
        const c = this.#queue[i]!;
        const best = this.#queue[next];
        if (c.at <= until && (!best || c.at < best.at || (c.at === best.at && c.seq < best.seq))) next = i;
      }
      if (next < 0) break;
      const [event] = this.#queue.splice(next, 1);
      this.now = event!.at;
      event!.run();
    }
    this.now = until;
  }

  /** mulberry32 */
  random() {
    this.#random = (this.#random + 0x6d2b79f5) | 0;
    let t = Math.imul(this.#random ^ (this.#random >>> 15), 1 | this.#random);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  chance(probability: number) {
    return this.random() < probability;
  }
}
