import type { Painter } from './canvas';

const LINES = 10;
const STEP = 8;

export const wave: Painter = (ctx, width, height, time, tokens) => {
  const amplitude = Math.min(height / (LINES + 1), 60) * 0.45;

  ctx.beginPath();
  for (let line = 0; line < LINES; line++) {
    const base = (height * (line + 1)) / (LINES + 1);
    for (let x = 0; x <= width + STEP; x += STEP) {
      // Louder towards the middle, like a waveform.
      const envelope = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(x / width, 1));
      const offset =
        Math.sin(x * 0.006 + time * 0.35 + line * 0.7) * 0.6 +
        Math.sin(x * 0.015 - time * 0.22 + line * 1.9) * 0.3 +
        Math.sin(x * 0.033 + time * 0.5 + line * 3.1) * 0.1;
      const y = base + offset * amplitude * envelope;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.strokeStyle = tokens.inkMuted;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  ctx.stroke();
};
