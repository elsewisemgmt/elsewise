// Rotates the homepage hero through every artist, each for the same time, in a fresh random order per page load.
// Pauses on user request, hover, focus on a slide link and hidden tabs. Under reduced motion it never autoplays and offers "Next artist".
const INTERVAL = 5000;

const root = document.querySelector<HTMLElement>('[data-hero-rotation]');

if (root) {
  const frame = root.querySelector<HTMLElement>('.rotation__frame')!;
  const slides = [...root.querySelectorAll<HTMLElement>('[data-slide]')];
  const control = root.querySelector<HTMLButtonElement>('[data-rotation-control]')!;
  const icons = [...control.querySelectorAll<SVGElement>('[data-icon]')];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Fisher–Yates shuffle of slide indexes.
  const order = slides.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  let position = 0;
  let current = slides[order[0]];
  let timer: number | undefined;
  let userPaused = false;
  let hovering = false;
  let focused = false;

  function show(slide: HTMLElement, animate: boolean) {
    if (animate) {
      for (const other of slides) {
        if (other === slide) continue;
        if (other === current) other.dataset.state = 'leaving';
        else delete other.dataset.state;
      }
    } else {
      for (const other of slides) if (other !== slide) delete other.dataset.state;
    }
    for (const other of slides) other.inert = other !== slide;
    const image = slide.querySelector('img');
    if (image) image.loading = 'eager';
    slide.dataset.state = 'active';
    current = slide;
  }

  function advance() {
    position = (position + 1) % order.length;
    show(slides[order[position]], !motion.matches);
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = undefined;
    if (motion.matches || userPaused || hovering || focused || document.hidden) return;
    timer = window.setTimeout(() => {
      advance();
      schedule();
    }, INTERVAL);
  }

  function syncControl() {
    const reduced = motion.matches;
    const mode = reduced ? 'next' : userPaused ? 'play' : 'pause';
    for (const icon of icons) icon.toggleAttribute('data-active', icon.dataset.icon === mode);
    control.setAttribute('aria-label', reduced ? 'Next artist' : `${userPaused ? 'Play' : 'Pause'} artist rotation`);
    if (reduced) control.removeAttribute('aria-pressed');
    else control.setAttribute('aria-pressed', String(userPaused));
  }

  frame.dataset.static = '';
  show(current, false);
  requestAnimationFrame(() => requestAnimationFrame(() => delete frame.dataset.static));

  if (slides.length > 1) {
    control.hidden = false;
    syncControl();
    schedule();

    control.addEventListener('click', () => {
      if (motion.matches) {
        advance();
        return;
      }
      userPaused = !userPaused;
      syncControl();
      schedule();
    });
    root.addEventListener('mouseenter', () => {
      hovering = true;
      schedule();
    });
    root.addEventListener('mouseleave', () => {
      hovering = false;
      schedule();
    });
    // Focus on a slide link (the artist name) holds the rotation; the control stays out so Play works from the keyboard.
    frame.addEventListener('focusin', (event) => {
      focused = (event.target as Element).closest('[data-slide]') !== null;
      schedule();
    });
    frame.addEventListener('focusout', () => {
      focused = false;
      schedule();
    });
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', () => {
      syncControl();
      schedule();
    });
  }
}
