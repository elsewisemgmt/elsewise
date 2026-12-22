const MAX_DESCRIPTION = 160;

/** Titles and descriptions use a normal hyphen: em dashes and spaced en dashes become " - ", ranges become "-". */
export function plainDashes(text: string): string {
  return text
    .replace(/\s*—\s*/g, ' - ')
    .replace(/\s+–\s+/g, ' - ')
    .replace(/–/g, '-');
}

/** Serialises JSON-LD for an inline script; `<` is escaped so content can never close the tag. */
export function serializeJsonLd(data: object | object[]): string {
  return JSON.stringify(data, (_key, value) => (typeof value === 'string' ? plainDashes(value) : value)).replace(
    /</g,
    '\\u003c',
  );
}

/** The Organization entity shared by the home and About pages. */
export function organizationJsonLd(site: URL | undefined, email: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Elsewise',
    url: new URL('/', site).href,
    logo: new URL('/apple-touch-icon.png', site).href,
    email,
    address: { '@type': 'PostalAddress', addressLocality: 'Amsterdam', addressCountry: 'NL' },
  };
}

/** A BreadcrumbList from ordered name/path pairs; paths are resolved against the site URL. */
export function breadcrumbJsonLd(site: URL | undefined, crumbs: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: new URL(crumb.path, site).href,
    })),
  };
}

/** "Name - genres. Tagline. Managed by Elsewise, Amsterdam." trimmed to 160 characters at a word boundary. */
export function artistDescription(name: string, genres: string[], tagline: string): string {
  const head = `${name}${genres.length > 0 ? ` - ${genres.join(', ')}` : ''}.`;
  const trimmed = tagline.trim();
  const sentence = trimmed && !/[.!?…]$/.test(trimmed) ? `${trimmed}.` : trimmed;
  const full = plainDashes([head, sentence, 'Managed by Elsewise, Amsterdam.'].filter(Boolean).join(' '));
  if (full.length <= MAX_DESCRIPTION) return full;
  const cut = full.slice(0, MAX_DESCRIPTION - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(' '));
  return `${atWord.replace(/[\s,;:.-]+$/, '')}…`;
}
