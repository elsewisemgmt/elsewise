/**
 * The animated page backgrounds: values match <html data-bg="…"> (components/pd/Background.astro
 * and scripts/bg). The labels are what editors pick from in Keystatic, under Site settings.
 */
export const BACKGROUNDS = [
  { label: 'None', value: 'none' },
  { label: 'Dots', value: 'dots' },
  { label: 'Light', value: 'light' },
  { label: 'Grain', value: 'grain' },
  { label: 'Contours', value: 'contours' },
  { label: 'Wave', value: 'wave' },
  { label: 'Mesh', value: 'mesh' },
  { label: 'Halftone', value: 'halftone' },
  { label: 'Spectrum', value: 'spectrum' },
  { label: 'Spotlight', value: 'spotlight' },
  { label: 'Type', value: 'type' },
] as const;

export const BACKGROUND_VALUES = BACKGROUNDS.map((background) => background.value);

export const DEFAULT_BACKGROUND: (typeof BACKGROUNDS)[number]['value'] = 'dots';
