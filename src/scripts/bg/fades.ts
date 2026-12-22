// Marks the boundaries between sections of different colours, which global.css then blends.
// Script rather than CSS: a contrast-theme section redefines the tokens, so its neighbour cannot name its colour.

// Difference in relative luminance above which a one-sided fade would leave a visible band.
const STRONG = 0.4;

const channels = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);

function luminance(color: string) {
  const [r, g, b] = channels(color).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function markFades() {
  const page = getComputedStyle(document.documentElement).backgroundColor;
  // Plain sections have no background of their own, so theirs is the page's.
  const colorOf = (section: Element) => {
    const color = getComputedStyle(section).backgroundColor;
    return color === 'rgba(0, 0, 0, 0)' ? page : color;
  };

  for (const section of document.querySelectorAll<HTMLElement>('.section + .section')) {
    const previous = section.previousElementSibling as HTMLElement;
    const from = colorOf(previous);
    const to = colorOf(section);
    if (from === to) continue;
    section.dataset.fade = '';

    if (Math.abs(luminance(from) - luminance(to)) <= STRONG) {
      section.style.setProperty('--fade-from', from);
      continue;
    }
    // Both sides meet the halfway colour at the boundary.
    const below = channels(to);
    const middle = `rgb(${channels(from).map((value, i) => (value + below[i]) / 2).join(' ')})`;
    section.style.setProperty('--mix-top', middle);
    section.dataset.mixTop = '';
    previous.style.setProperty('--mix-bottom', middle);
    previous.dataset.mixBottom = '';
    previous.dataset.fade = '';
  }
}
