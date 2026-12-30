import { useEffect, useReducer, useRef } from 'react';

import type { Engine } from '@/lib/sim/engine';
import { useReducedMotion } from './use-media';

/**
 * Drives a simulation in real time while it is visible, and re-renders the caller about ten times a second.
 * With reduced motion the model still runs, in half-second steps and without moving tokens.
 */
export function useEngineClock(engine: Engine, running: boolean) {
  const [version, refresh] = useReducer((n: number) => n + 1, 0);
  const reduced = useReducedMotion();
  const lastRender = useRef(0);

  useEffect(() => {
    if (!running) return;
    if (reduced) {
      const timer = setInterval(() => {
        engine.advance(500);
        refresh();
      }, 500);
      return () => clearInterval(timer);
    }
    let previous = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // A long gap means the tab was in the background: resume instead of catching up.
      engine.advance(Math.min(now - previous, 60));
      previous = now;
      if (now - lastRender.current > 100) {
        lastRender.current = now;
        refresh();
      }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [engine, running, reduced]);

  return { version, refresh, reduced };
}
