import { prefersReducedMotion } from './motion';

const wrapper = document.querySelector<HTMLElement>('[data-back-to-top]');
const button = wrapper?.querySelector<HTMLButtonElement>('button');
const brand = document.querySelector<HTMLElement>('.nav__brand');

if (wrapper && button) {
  let queued = false;

  function update() {
    queued = false;
    const show = window.scrollY > window.innerHeight;
    wrapper!.toggleAttribute('data-visible', show);
    wrapper!.inert = !show;
  }

  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  window.addEventListener('resize', update);

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    brand?.focus({ preventScroll: true });
  });

  update();
}
