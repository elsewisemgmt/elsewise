/**
 * The site's colour schemes: ids match the `[data-scheme="…"]` blocks in
 * src/styles/global.css. Change DEFAULT_SCHEME to re-colour the whole site.
 */
export const schemes = [
  { id: 'paddock', label: 'Paddock' },
  { id: 'canal', label: 'Canal' },
  { id: 'oxblood', label: 'Oxblood' },
  { id: 'ultramarine', label: 'Ultramarine' },
  { id: 'concrete', label: 'Concrete' },
  { id: 'mono', label: 'Mono' },
] as const;

export type SchemeId = (typeof schemes)[number]['id'];

export const DEFAULT_SCHEME: SchemeId = 'mono';
