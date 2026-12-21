// On the homepage, marks the nav button and menu link of the section in view as current.
// Elsewhere the server already marks the current page.
if (location.pathname === '/') {
  const ids = ['roster', 'news', 'about', 'contact'];
  const sections = ids.flatMap((id) => {
    const element = document.getElementById(id);
    return element ? [element] : [];
  });
  const targets = [...document.querySelectorAll<HTMLElement>('[data-spy]')];
  const visible = new Set<string>();
  let clicked: string | undefined;
  let settle: ReturnType<typeof setTimeout> | undefined;

  function setCurrent(id: string | undefined) {
    for (const target of targets) {
      const on = target.dataset.spy === id;
      target.toggleAttribute('data-current', on);
      if (on) target.setAttribute('aria-current', 'location');
      else target.removeAttribute('aria-current');
    }
  }

  function update() {
    if (clicked) return;
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const last = sections.at(-1)?.id;
    setCurrent(atBottom ? last : ids.filter((id) => visible.has(id)).at(-1));
  }

  // A click keeps its section current until the scroll it started has gone quiet.
  function release() {
    clicked = undefined;
    update();
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      }
      update();
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  for (const section of sections) observer.observe(section);

  window.addEventListener(
    'scroll',
    () => {
      if (clicked) {
        clearTimeout(settle);
        settle = setTimeout(release, 150);
      }
      update();
    },
    { passive: true },
  );
  window.addEventListener('resize', update);

  for (const target of targets) {
    target.addEventListener('click', () => {
      clicked = target.dataset.spy;
      setCurrent(clicked);
      clearTimeout(settle);
      settle = setTimeout(release, 300);
    });
  }

  update();
}
