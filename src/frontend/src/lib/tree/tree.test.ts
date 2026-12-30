import { describe, expect, it } from 'vitest';

import { bundles } from '@/test/render';
import { cameraAt, timeAt } from './camera';
import { drawWood, growTree, leafSize, STAGES, theTree, VIEW } from './tree';

const length = (time: number) => Object.values(drawWood(theTree(), time)).join('').length;
const visible = (time: number) => theTree().leaves.filter((l) => leafSize(l, time) > 0);

describe('career tree', () => {
  it('has one part for every stage of the roadmap', () => {
    expect(bundles.en.content.roadmap).toHaveLength(STAGES);
  });

  it('is the same tree on the server and in the browser', () => {
    expect(growTree()).toEqual(growTree());
  });

  it('grows from roots to a full crown', () => {
    const sizes = Array.from({ length: STAGES }, (_, i) => length(i + 1));
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(visible(1)).toHaveLength(0);
    const crowns = [3, 4, 5, 6, 7, 8].map((time) => visible(time).length);
    expect(crowns).toEqual([...crowns].sort((a, b) => a - b));
    expect(crowns[0]).toBeGreaterThan(5);
    // Only the leaves of the seedling are gone at the end.
    expect(theTree().leaves.length - visible(STAGES).length).toBe(4);
  });

  it('stays inside the picture and above the ground', () => {
    for (const { x, y } of theTree().leaves) {
      expect(x).toBeGreaterThan(VIEW.x);
      expect(x).toBeLessThan(VIEW.x + VIEW.width);
      expect(y).toBeGreaterThan(VIEW.y);
      expect(y).toBeLessThan(VIEW.ground);
    }
  });
});

describe('reading position', () => {
  const stages = [{ top: -900, height: 600 }, { top: -300, height: 600 }, { top: 300, height: 600 }];

  it('turns the stage under the eyes into the age of the tree', () => {
    expect(timeAt(stages.map((s) => ({ ...s, top: s.top + 2000 })), 500)).toBe(0);
    expect(timeAt(stages, 0)).toBeCloseTo(1 + (1.35 * 300) / 600);
    expect(timeAt(stages, 290)).toBe(2);
    expect(timeAt(stages, 5000)).toBe(3);
  });

  it('starts close to the roots and ends with the whole tree', () => {
    expect(cameraAt(0).height).toBeLessThan(VIEW.height * 0.75);
    expect(cameraAt(STAGES)).toEqual({ x: VIEW.x, y: VIEW.y, width: VIEW.width, height: VIEW.height });
  });
});
