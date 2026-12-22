import { clear, type Painter } from './canvas';
import { noise } from './noise';

const BARS = 56;

export const spectrum: Painter = (ctx, width, height, time, tokens) => {
  const slot = width / BARS;
  const barWidth = Math.max(2, slot * 0.3);
  const tallest = height * 0.3;

  // Fades upwards, so the bars are faintest where they reach furthest into the page.
  const gradient = ctx.createLinearGradient(0, height, 0, height - tallest);
  gradient.addColorStop(0, tokens.inkMuted);
  gradient.addColorStop(1, clear(ctx, tokens.inkMuted));
  ctx.fillStyle = gradient;
  ctx.globalAlpha = 0.24;

  for (let bar = 0; bar < BARS; bar++) {
    const level =
      noise(bar * 0.35, time * 0.9, 0) * 0.75 + (Math.sin(time * 1.3 + bar * 0.45) * 0.5 + 0.5) * 0.25;
    const barHeight = tallest * (0.1 + 0.9 * level);
    ctx.fillRect(bar * slot + (slot - barWidth) / 2, height - barHeight, barWidth, barHeight);
  }
};
