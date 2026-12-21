const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const menu = document.querySelector<HTMLElement>('[data-menu]');
const nav = document.querySelector<HTMLElement>('[data-nav]');

function setOpen(open: boolean) {
  if (!toggle || !menu || !nav) return;
  toggle.setAttribute('aria-expanded', String(open));
  menu.dataset.open = String(open);
  menu.inert = !open;
  nav.toggleAttribute('data-menu-open', open);
  document.documentElement.classList.toggle('menu-open', open);
}

if (toggle && menu && nav) {
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));

  // Same-page links such as /#roster do not reload, so the menu has to close itself.
  menu.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    setOpen(false);
    toggle.focus();
  });

  // The overlay is phone-only: leaving that width must close it and release the scroll lock.
  window.matchMedia('(min-width: 768px)').addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) setOpen(false);
  });
}
