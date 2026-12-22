import type { Painter } from './canvas';
import { noise } from './noise';

// Grid step of the sampled field and size of one noise feature, in CSS pixels.
const STEP = 16;
const SCALE = 320;
// Noise units per second: the slow morph.
const DRIFT = 0.035;
const LEVELS = [0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74];

export const contours: Painter = (ctx, width, height, time, tokens) => {
  const columns = Math.ceil(width / STEP) + 1;
  const rows = Math.ceil(height / STEP) + 1;
  const field = new Float32Array(columns * rows);
  const z = time * DRIFT;

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = (column * STEP) / SCALE;
      const y = (row * STEP) / SCALE;
      field[row * columns + column] = noise(x, y, z) * 0.75 + noise(x * 2, y * 2, z * 1.5) * 0.25;
    }
  }

  // Marching squares: join the points where each level crosses a cell's edges.
  ctx.beginPath();
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const i = row * columns + column;
      const tl = field[i];
      const tr = field[i + 1];
      const br = field[i + columns + 1];
      const bl = field[i + columns];
      const low = Math.min(tl, tr, br, bl);
      const high = Math.max(tl, tr, br, bl);
      const x = column * STEP;
      const y = row * STEP;

      for (const level of LEVELS) {
        if (level < low || level >= high) continue;
        const points: [number, number][] = [];
        if (tl > level !== tr > level) points.push([x + (STEP * (level - tl)) / (tr - tl), y]);
        if (tr > level !== br > level) points.push([x + STEP, y + (STEP * (level - tr)) / (br - tr)]);
        if (bl > level !== br > level) points.push([x + (STEP * (level - bl)) / (br - bl), y + STEP]);
        if (tl > level !== bl > level) points.push([x, y + (STEP * (level - tl)) / (bl - tl)]);
        for (let p = 0; p + 1 < points.length; p += 2) {
          ctx.moveTo(...points[p]);
          ctx.lineTo(...points[p + 1]);
        }
      }
    }
  }
  ctx.strokeStyle = tokens.inkMuted;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  ctx.stroke();
};
