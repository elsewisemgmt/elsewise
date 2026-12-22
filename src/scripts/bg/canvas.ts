import { prefersReducedMotion } from '../motion';

export interface Tokens {
  ink: string;
  inkMuted: string;
  accent: string;
  line: string;
}

export interface Painter {
  /** Paints one whole frame onto a cleared canvas. `time` is in seconds; 0 is the static frame. */
  (ctx: CanvasRenderingContext2D, width: number, height: number, time: number, tokens: Tokens): void;
  /** Backing pixels per CSS pixel, for soft effects that can be upscaled. Defaults to the device's, capped at 2. */
  resolution?: number;
  /** Sets up anything the painter listens to. */
  start?: () => void;
}

/** The same colour fully transparent, so a gradient can fade without greying. Needs an opaque token colour. */
export function clear(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  return `${ctx.fillStyle}00`;
}

// A millisecond of slack so a 60Hz display lands on every second frame.
const FRAME = 1000 / 30 - 1;

/**
 * Runs a painter on every given canvas at up to 30fps. Each canvas takes its
 * colours from where it sits, so one inside a light section draws dark marks.
 */
export function runCanvas(canvases: HTMLCanvasElement[], paint: Painter) {
  const surfaces = canvases.flatMap((canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];
    const styles = getComputedStyle(canvas);
    const token = (name: string) => styles.getPropertyValue(name).trim();
    const tokens: Tokens = {
      ink: token('--ink'),
      inkMuted: token('--ink-muted'),
      accent: token('--accent'),
      line: token('--line'),
    };
    return [{ canvas, ctx, tokens, section: canvas.closest('.section'), width: 0, height: 0 }];
  });
  paint.start?.();

  let frame: number | undefined;
  let last = 0;

  function onScreen(section: Element | null) {
    if (!section) return true;
    const { top, bottom } = section.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight;
  }

  function render(surface: (typeof surfaces)[number]) {
    const { ctx, width, height, tokens } = surface;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    paint(ctx, width, height, prefersReducedMotion.matches ? 0 : last / 1000, tokens);
  }

  function resize() {
    const ratio = paint.resolution ?? Math.min(window.devicePixelRatio || 1, 2);
    for (const surface of surfaces) {
      const { canvas, ctx } = surface;
      surface.width = canvas.clientWidth;
      surface.height = canvas.clientHeight;
      canvas.width = Math.round(surface.width * ratio);
      canvas.height = Math.round(surface.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      render(surface);
    }
  }

  function tick(time: number) {
    frame = requestAnimationFrame(tick);
    if (time - last < FRAME) return;
    last = time;
    for (const surface of surfaces) if (onScreen(surface.section)) render(surface);
  }

  function sync() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    if (prefersReducedMotion.matches) surfaces.forEach(render);
    else if (!document.hidden) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', sync);
  prefersReducedMotion.addEventListener('change', sync);
  resize();
  sync();
}
