import { clear, type Painter } from './canvas';

const PITCH = 64;
// Share of the remaining distance the light covers each frame.
const LAG = 0.08;

let pointer: { x: number; y: number } | undefined;
let light: { x: number; y: number } | undefined;
let updated = -1;

export const spotlight: Painter = (ctx, width, height, time, tokens) => {
  // With no mouse or pen (touch screens, or before the first move) the light wanders by itself.
  const target = (time > 0 && pointer) || {
    x: width * (0.5 + Math.sin(time * 0.13) * 0.3),
    y: height * (0.4 + Math.sin(time * 0.19) * 0.2),
  };
  if (!light || time === 0) light = { ...target };
  // Every canvas paints the same frame, so the light moves once per frame.
  else if (time !== updated) {
    light.x += (target.x - light.x) * LAG;
    light.y += (target.y - light.y) * LAG;
  }
  updated = time;

  ctx.beginPath();
  for (let x = PITCH / 2; x < width; x += PITCH) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = PITCH / 2; y < height; y += PITCH) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = tokens.line;
  ctx.globalAlpha = 0.5;
  ctx.stroke();

  const glow = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 360);
  glow.addColorStop(0, tokens.inkMuted);
  glow.addColorStop(1, clear(ctx, tokens.inkMuted));
  ctx.strokeStyle = glow;
  ctx.globalAlpha = 0.35;
  ctx.stroke();
};

spotlight.start = () => {
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'touch') pointer = { x: event.clientX, y: event.clientY };
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => (pointer = undefined));
};
