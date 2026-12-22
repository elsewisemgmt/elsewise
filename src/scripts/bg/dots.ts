import type { Painter } from './canvas';

const PITCH = 24;
// Seconds between ripples, and how long each takes to cross the screen.
const PERIOD = 7;
const TRAVEL = 5.5;
// Half-width of the ripple band, in CSS pixels.
const BAND = 90;

export const dots: Painter = (ctx, width, height, time, tokens) => {
  // Each ripple starts from a different, repeatable spot.
  const cycle = Math.floor(time / PERIOD);
  const originX = width * ((cycle * 0.618 + 0.2) % 1);
  const originY = height * ((cycle * 0.382 + 0.3) % 1);
  const progress = Math.min((time % PERIOD) / TRAVEL, 1);
  const radius = progress * Math.hypot(width, height);
  const strength = Math.sin(Math.PI * progress);

  ctx.fillStyle = tokens.line;
  for (let y = PITCH / 2; y < height; y += PITCH) {
    for (let x = PITCH / 2; x < width; x += PITCH) ctx.fillRect(x, y, 1.5, 1.5);
  }

  ctx.fillStyle = tokens.inkMuted;
  for (let y = PITCH / 2; y < height; y += PITCH) {
    for (let x = PITCH / 2; x < width; x += PITCH) {
      const offset = (Math.hypot(x - originX, y - originY) - radius) / BAND;
      if (Math.abs(offset) > 2) continue;
      ctx.globalAlpha = Math.exp(-offset * offset) * strength * 0.6;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
};
