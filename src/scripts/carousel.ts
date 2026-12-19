/**
 * Featured news and artist carousel, no dependencies.
 *
 * Auto-advancing content is a genuine accessibility hazard, so it is bounded:
 *
 *  - reduced motion never autoplays; the controls still work manually
 *  - it pauses on hover and on keyboard focus, and while the tab is hidden
 *  - there is a real pause control, because hover is not available on touch
 *  - inactive slides are `inert`, so their links stay out of the tab order
 *
 * Without JS the first slide is shown and the controls stay hidden.
 *
 * Artist slots are rotated from a shuffle bag, so every featured artist is
 * shown once before any repeats. The page renders the artists A-Z; the
 * rotation swaps cards between slots (and the hidden spare pool) rather than
 * cloning them.
 */
import { prefersReducedMotion } from './motion';

/** Fisher-Yates, on a copy. */
function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function setupCarousel(root: HTMLElement) {
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  const dots = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dot]'));
  const toggle = root.querySelector<HTMLButtonElement>('[data-toggle]');
  if (slides.length < 2) return;

  const interval = Number(root.dataset.interval) || 7000;
  let index = 0;
  let timer: number | undefined;
  /** The reader asked for it to stop; hover and focus must not undo that. */
  let stoppedByUser = prefersReducedMotion.matches;
  let suspended = false;

  root.setAttribute('data-enhanced', '');

  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-artist]'));
  const artists = [...new Set(cards.map((card) => card.dataset.artist as string))];
  const isArtistSlide = (i: number) => slides[i].dataset.slideKind === 'artist';
  const cardIn = (slide: HTMLElement) => slide.querySelector<HTMLElement>('[data-artist]');
  let bag: string[] = [];
  /** Slides already shown once. The first pass uses the arrangement made at setup. */
  const visited = new Set([0]);

  /** Draw the next artist, never the one currently on screen. */
  const draw = (avoid?: string) => {
    if (bag.length === 0) bag = shuffle(artists);
    let i = bag.findIndex((artist) => artist !== avoid);
    if (i === -1) {
      // Only the on-screen artist is left in the bag: start the next round.
      bag = bag.concat(shuffle(artists));
      i = Math.max(
        bag.findIndex((artist) => artist !== avoid),
        0,
      );
    }
    return bag.splice(i, 1)[0];
  };

  const syncLabel = (slide: Element | null) => {
    const i = slide ? slides.indexOf(slide as HTMLElement) : -1;
    const name = slide && cardIn(slide as HTMLElement)?.dataset.artistName;
    if (i !== -1 && name) dots[i]?.setAttribute('aria-label', name);
  };

  /**
   * Put the card for `artist` into `slide`, swapping it with the card there
   * so no slot is ever left empty. `locked` is the slide on screen, which
   * must not be disturbed.
   */
  const place = (slide: HTMLElement, artist: string, locked: HTMLElement) => {
    const current = cardIn(slide);
    if (!current || current.dataset.artist === artist) return;
    const source = cards.find((card) => card.dataset.artist === artist && !locked.contains(card));
    if (!source) return;

    const marker = document.createComment('');
    current.replaceWith(marker);
    source.replaceWith(current);
    marker.replaceWith(source);

    // Cards waiting in the pool or in other slots may still be lazy; a lazy
    // image shown mid-fade would flash empty.
    source.querySelectorAll('img').forEach((img) => {
      img.loading = 'eager';
    });
    syncLabel(slide);
    syncLabel(current.closest('[data-slide]'));
  };

  const show = (next: number) => {
    const target = (next + slides.length) % slides.length;
    if (target !== index && isArtistSlide(target) && visited.has(target)) {
      const outgoing = cardIn(slides[index])?.dataset.artist;
      place(slides[target], draw(outgoing), slides[index]);
    }
    visited.add(target);
    index = target;
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.toggleAttribute('data-active', active);
      slide.inert = !active;
    });
    dots.forEach((dot, i) => {
      dot.setAttribute('aria-selected', i === index ? 'true' : 'false');
    });
  };

  const stop = () => {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
    root.removeAttribute('data-playing');
  };

  const start = () => {
    stop();
    if (stoppedByUser || suspended || prefersReducedMotion.matches) return;
    root.setAttribute('data-playing', '');
    timer = window.setInterval(() => show(index + 1), interval);
  };

  /** Pause for hover, focus or a hidden tab without clearing the user's choice. */
  const suspend = () => {
    suspended = true;
    stop();
  };

  const resume = () => {
    suspended = false;
    start();
  };

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      show(i);
      // Restart the interval so a chosen slide gets its full time.
      if (!stoppedByUser && !suspended) start();
    });
  });

  toggle?.addEventListener('click', () => {
    stoppedByUser = !stoppedByUser;
    toggle.setAttribute('aria-pressed', String(stoppedByUser));
    toggle.textContent = stoppedByUser ? 'Play' : 'Pause';
    if (stoppedByUser) stop();
    else start();
  });

  root.addEventListener('mouseenter', suspend);
  root.addEventListener('mouseleave', resume);
  root.addEventListener('focusin', suspend);
  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) resume();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else resume();
  });

  prefersReducedMotion.addEventListener('change', () => {
    stoppedByUser = prefersReducedMotion.matches;
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(stoppedByUser));
      toggle.textContent = stoppedByUser ? 'Play' : 'Pause';
    }
    if (stoppedByUser) stop();
    else start();
  });

  if (toggle && stoppedByUser) {
    toggle.setAttribute('aria-pressed', 'true');
    toggle.textContent = 'Play';
  }

  // Arrange the other artist slots up front so the first loop is already
  // shuffled. The first slide is visible immediately, so it is left alone and
  // counts as already drawn.
  if (isArtistSlide(0)) {
    const first = cardIn(slides[0])?.dataset.artist;
    bag = shuffle(artists).filter((artist) => artist !== first);
  }
  slides.forEach((slide, i) => {
    if (i > 0 && isArtistSlide(i)) place(slide, draw(), slides[0]);
  });

  show(0);
  start();
}

for (const root of document.querySelectorAll<HTMLElement>('[data-featured-carousel]')) {
  setupCarousel(root);
}
