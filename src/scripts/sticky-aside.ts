/**
 * Makes the artist "At a glance" sidebar sticky only when it can be seen whole.
 *
 * A sticky element taller than the viewport pins its top edge, so its lower
 * part can never be scrolled into view. Sticky is therefore opt-in: this marks
 * the aside [data-sticky] while it fits, and the stylesheet does the rest.
 * Without JS the aside simply scrolls with the page.
 */

/** Twice the sticky top offset in the page stylesheet (--space-lg, 2rem). */
const VERTICAL_ROOM = 64;

const aside = document.querySelector<HTMLElement>('[data-sticky-aside]');

if (aside) {
  const update = () => {
    aside.toggleAttribute('data-sticky', aside.offsetHeight + VERTICAL_ROOM <= window.innerHeight);
  };

  new ResizeObserver(update).observe(aside);
  window.addEventListener('resize', update);
  update();
}
