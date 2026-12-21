// Rises the lines of each ImpactHeading into view once it scrolls on screen.
// CSS only hides lines when <html> carries .reveal-ready (set before paint, never under reduced motion).
const headings = [...document.querySelectorAll<HTMLElement>('[data-line-reveal]')];

function show(heading: HTMLElement) {
  heading.dataset.in = '';
}

if (headings.length > 0) {
  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          show(entry.target as HTMLElement);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    for (const heading of headings) observer.observe(heading);
  } else {
    headings.forEach(show);
  }
}
