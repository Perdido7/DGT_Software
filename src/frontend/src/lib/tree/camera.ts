import { along } from './geometry';
import { STAGES, VIEW } from './tree';

/** The picture starts close to the roots and steps back as the tree grows. */
const ZOOM = [[0, 0.68], [1, 0.76], [2, 0.84], [3.2, 0.92], [4.6, 1]] as const;
/** How far the ground is lifted, as a part of the picture, while there is nothing above it yet. */
const LIFT = [[0, 0.2], [1.2, 0.17], [2.6, 0.06], [3.8, 0]] as const;

export function cameraAt(time: number) {
  const zoom = along(ZOOM, time);
  const [width, height] = [VIEW.width * zoom, VIEW.height * zoom];
  return { x: VIEW.x + (VIEW.width - width) / 2, y: VIEW.y + VIEW.height - height * (1 - along(LIFT, time)), width, height };
}

/**
 * Time in the life of the tree for a reader whose eyes are at `line`. A stage has finished growing
 * a little before its text leaves, so that the reader sees the result.
 */
export function timeAt(stages: { top: number; height: number }[], line: number) {
  const reading = stages.findLastIndex((s) => s.top <= line);
  if (reading < 0) return 0;
  const { top, height } = stages[reading]!;
  return Math.min(STAGES, reading + Math.min(1, (1.35 * (line - top)) / height));
}
