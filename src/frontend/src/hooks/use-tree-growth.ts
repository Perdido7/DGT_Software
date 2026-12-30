import { useEffect, useState, type RefObject } from 'react';

import { cameraAt, timeAt } from '@/lib/tree/camera';
import { drawWood, leafSize, leafTransform, STAGES, theTree, type Wood } from '@/lib/tree/tree';
import { useReducedMotion } from './use-media';

/**
 * Ties the drawing in `frame` to the reading position in `list`. The drawing changes up to sixty times a second,
 * so it is written to the document directly. React only hears when another stage is being read.
 */
export function useTreeGrowth(frame: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!frame.current || !list.current) return;
    const drawing = connect(frame.current);
    const stages = [...list.current.children];
    const wide = window.matchMedia('(min-width: 64rem)');
    let shown = -1;
    let target = STAGES;
    let handle = 0;
    let previous = 0;

    const measure = () => {
      const rows = stages.map((s) => s.getBoundingClientRect());
      target = timeAt(rows, window.innerHeight * (wide.matches ? 0.6 : 0.74));
      setActive(Math.min(STAGES - 1, Math.floor(target)));
      if (!reduced && !handle) handle = requestAnimationFrame(step);
    };
    const step = (now: number) => {
      const elapsed = Math.min(64, now - previous || 16);
      previous = now;
      const rest = target - shown;
      // The first frame happens before the drawing is on the screen, so it may jump.
      shown = shown < 0 || Math.abs(rest) < 0.004 ? target : shown + rest * (1 - Math.exp(-elapsed / 130));
      drawing.show(shown);
      handle = shown === target ? 0 : requestAnimationFrame(step);
      if (!handle) previous = 0;
    };

    if (reduced) drawing.show(STAGES);
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(handle);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [frame, list, reduced]);

  return active;
}

function connect(frame: HTMLElement) {
  const svg = frame.querySelector('svg')!;
  const wood = [...svg.querySelectorAll<SVGPathElement>('[data-wood]')];
  const labels = [...frame.querySelectorAll<HTMLElement>('[data-at]')].map((element) => {
    const [x, y, from] = element.dataset.at!.split(' ').map(Number) as [number, number, number];
    return { element, x, y, from };
  });
  const leaves = [...svg.querySelectorAll<SVGUseElement>('[data-leaves] use')];
  const sizes = new Array<number>(leaves.length).fill(1);
  const { drawn } = theTree();

  return {
    show(time: number) {
      const paths = drawWood(theTree(), time);
      for (const path of wood) path.setAttribute('d', paths[path.dataset.wood as keyof Wood]);
      leaves.forEach((element, i) => {
        const size = leafSize(drawn[i]!, time);
        if (size === sizes[i]) return;
        sizes[i] = size;
        element.style.display = size > 0 ? '' : 'none';
        element.setAttribute('transform', leafTransform(drawn[i]!, size));
      });
      const view = cameraAt(time);
      svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
      for (const { element, x, y, from } of labels) {
        element.style.left = `${((x - view.x) / view.width) * 100}%`;
        element.style.top = `${((y - view.y) / view.height) * 100}%`;
        element.toggleAttribute('data-hidden', time < from);
      }
    },
  };
}
