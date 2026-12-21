/** The colour schemes selectable in the preview switcher. The first is the default. */
export const schemes = [
  { id: 'paddock', label: 'Paddock' },
  { id: 'canal', label: 'Canal' },
  { id: 'oxblood', label: 'Oxblood' },
  { id: 'ultramarine', label: 'Ultramarine' },
  { id: 'concrete', label: 'Concrete' },
  { id: 'mono', label: 'Mono' },
] as const;

export const SCHEME_STORAGE_KEY = 'elsewise-scheme';
