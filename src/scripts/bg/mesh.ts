import { clear, type Painter } from './canvas';
import { noise } from './noise';

const SPOTS = 5;
// Noise units per second along each spot's path.
const DRIFT = 0.045;

export const mesh: Painter = (ctx, width, height, time, tokens) => {
  const radius = Math.max(width, height) * 0.4;
  // Noise sits mostly mid-range, so it is stretched to carry the spots to the edges.
  const place = (seed: number, size: number) => (noise(seed, time * DRIFT, 0) * 2 - 0.5) * size;

  const spot = (seed: number, color: string, alpha: number) => {
    const x = place(seed, width);
    const y = place(seed + 50, height);
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, clear(ctx, color));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  };

  for (let i = 0; i < SPOTS; i++) spot(i * 7 + 1, tokens.ink, 0.035);
  // Mono's accent is its ink: only schemes with a coloured accent get the extra hint.
  if (tokens.accent !== tokens.ink) spot(101, tokens.accent, 0.035);
};

mesh.resolution = 1 / 8;
