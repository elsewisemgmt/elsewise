// Starts the background named by <html data-bg>. "grain", "light" and "type" are CSS only (Background.astro).
// With <html data-bg-all> sections fade into each other, and each one with a solid background gets its own copy of the layer.
import { BACKGROUND_VALUES } from '../../lib/backgrounds';
import { runCanvas, type Painter } from './canvas';
import { contours } from './contours';
import { dots } from './dots';
import { markFades } from './fades';
import { halftone } from './halftone';
import { mesh } from './mesh';
import { spectrum } from './spectrum';
import { spotlight } from './spotlight';
import { wave } from './wave';

const painters: Record<string, Painter | undefined> = { contours, dots, wave, mesh, halftone, spectrum, spotlight };
// Sections with their own solid background, which the page layer cannot show through.
const COVERING = '.section[data-theme="alt"], .section[data-tone]:not([data-tone="surface"]), .section[data-fade]';

const root = document.documentElement;
const layer = document.querySelector<HTMLElement>('body > .bg');

// Preview: ?bg= and ?bgall= override the Keystatic settings for this page view only.
const params = new URLSearchParams(location.search);
const requested = params.get('bg');
if (BACKGROUND_VALUES.some((value) => value === requested)) root.dataset.bg = requested!;
const requestedAll = params.get('bgall');
if (requestedAll === '0' || requestedAll === '1') root.toggleAttribute('data-bg-all', requestedAll === '1');

const name = root.dataset.bg ?? 'none';
const all = root.hasAttribute('data-bg-all');

if (all) markFades();

if (layer && name !== 'none') {
  const layers = [layer];
  if (all) {
    for (const section of document.querySelectorAll(COVERING)) {
      const copy = layer.cloneNode(true) as HTMLElement;
      section.prepend(copy);
      layers.push(copy);
    }
  }

  const paint = painters[name];
  if (paint) runCanvas(layers.map((element) => element.appendChild(document.createElement('canvas'))), paint);

  // One shared start time keeps the CSS animations of all copies in step.
  for (const animation of document.getAnimations()) {
    if (animation.effect instanceof KeyframeEffect && animation.effect.target?.closest('.bg')) animation.startTime = 0;
  }
}
