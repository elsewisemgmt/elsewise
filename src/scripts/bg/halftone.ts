import type { Painter } from './canvas';
import { noise } from './noise';

const PITCH = 12;
const ANGLE = (15 * Math.PI) / 180;
const COS = Math.cos(ANGLE);
const SIN = Math.sin(ANGLE);
// Size of one swelling shape in CSS pixels, and noise units per second.
const SCALE = 340;
const DRIFT = 0.08;

export const halftone: Painter = (ctx, width, height, time, tokens) => {
  // The rotated screen has to reach the corners, so it spans the diagonal.
  const reach = Math.ceil(Math.hypot(width, height) / 2 / PITCH) * PITCH;

  ctx.beginPath();
  for (let v = -reach; v <= reach; v += PITCH) {
    for (let u = -reach; u <= reach; u += PITCH) {
      const x = width / 2 + u * COS - v * SIN;
      const y = height / 2 + u * SIN + v * COS;
      if (x < 0 || x > width || y < 0 || y > height) continue;
      const radius = (noise(x / SCALE, y / SCALE, time * DRIFT) - 0.35) * 8;
      if (radius < 0.4) continue;
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, Math.min(radius, PITCH / 3), 0, Math.PI * 2);
    }
  }
  ctx.fillStyle = tokens.ink;
  ctx.globalAlpha = 0.07;
  ctx.fill();
};
