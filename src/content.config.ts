import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
// Astro 7 deprecates re-exporting zod from astro:content; import it directly.
import { z } from 'zod';
import { BACKGROUND_VALUES, DEFAULT_BACKGROUND } from './lib/backgrounds';

/**
 * Keystatic writes `null` or `""` for optional fields the editor left blank,
 * where zod's `.optional()` expects the key to be absent. These helpers bridge
 * that gap so a half-filled CMS entry fails on its own merits rather than on a
 * serialisation detail.
 */
const emptyToUndefined = (value: unknown) =>
  value === null || value === '' ? undefined : value;

const optionalUrl = z.preprocess(emptyToUndefined, z.url().optional());
const optionalText = z.preprocess(emptyToUndefined, z.string().min(1).optional());

/** Blank, whitespace-only and the literal "none" all mean "no credit". */
const optionalCredit = z.preprocess(
  (value) =>
    typeof value === 'string' && ['', 'none'].includes(value.trim().toLowerCase())
      ? undefined
      : emptyToUndefined(value),
  z.string().min(1).optional(),
);

/** A CSS object-position as two percentages, e.g. "50% 30%". */
const optionalImageFocus = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d{1,3}% \d{1,3}%$/, 'imageFocus must look like "50% 30%"')
    .optional(),
);

/** One headed list in an artist's "At a glance" block. */
const atAGlanceSection = z.object({
  heading: z.string().min(1),
  items: z
    .array(z.object({ label: optionalText, text: z.string().min(1) }))
    .min(1),
});

/**
 * A reference to a heavy file held outside the repo (R2 today).
 * Either a bare key or a full URL — see src/lib/assets.ts.
 */
const optionalAssetRef = optionalText;

/**
 * The single source of truth for an artist's external presence.
 *
 * Nothing else in the codebase may hold an artist URL. Every rendered link
 * list reads from here, so a wrong handle is fixed in exactly one place.
 */
const links = z
  .object({
    spotify: optionalUrl,
    appleMusic: optionalUrl,
    bandcamp: optionalUrl,
    instagram: optionalUrl,
    youtube: optionalUrl,
    tiktok: optionalUrl,
    website: optionalUrl,
  })
  .default({});

export type ArtistLinks = z.infer<typeof links>;

/**
 * A named person reachable by email, rendered as a mailto link.
 * Dropped entirely when the editor left the name blank.
 */
const contact = z.preprocess(
  (value) =>
    value && typeof value === 'object' && 'name' in value && value.name
      ? value
      : undefined,
  z.object({ name: z.string().min(1), email: z.email() }).optional(),
);

export type Contact = NonNullable<z.infer<typeof contact>>;

/** ~100 words, counted rather than approximated by character length. */
const shortBio = z
  .string()
  .refine((value) => value.trim().split(/\s+/).filter(Boolean).length <= 100, {
    message: 'shortBio must be 100 words or fewer',
  });

const artists = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/artists' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      tagline: z.string(),
      shortBio,
      role: optionalText,
      genres: z.array(z.string()).min(1),
      atAGlance: z.array(atAGlanceSection).default([]),
      status: z.enum(['active', 'associate', 'archived']).default('active'),

      // Alt text is a required schema field, not an afterthought: an artist
      // cannot be published with an undescribed hero image. Photographer
      // credit is optional, since some shots have no credit to give.
      heroImage: z.object({
        src: image(),
        alt: z.string().min(1),
        credit: optionalCredit,
      }),
      imageFocus: optionalImageFocus,

      // Shown in white on the roster card hover unless this is ticked.
      logoKeepColours: z.boolean().default(false),

      pressShots: z
        .array(
          z.object({
            src: image(),
            alt: z.string().min(1),
            credit: optionalCredit,
            /** Hi-res original for press and print use. */
            hiRes: optionalAssetRef,
          }),
        )
        .default([]),

      logo: z.preprocess(
        (value) =>
          value && typeof value === 'object' && 'src' in value && value.src
            ? value
            : undefined,
        z.object({ src: image(), alt: z.string().min(1) }).optional(),
      ),

      links,

      /**
       * Representation. Rendered as mailto links, so the email is required
       * whenever a name is given — a contact with no way to reach them is
       * worse than no contact at all. Keystatic writes an empty object when
       * the editor leaves both blank, which the preprocess drops.
       */
      manager: contact,
      bookingAgent: contact,

      techRider: optionalAssetRef,
      stagePlot: optionalAssetRef,
      bookingTerritories: optionalText,

      order: z.number().int().default(0),
    }),
  // longBio is the Markdoc body of the file, not a frontmatter field.
});

const news = defineCollection({
  loader: glob({ pattern: '**/*.mdoc', base: './src/content/news' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      excerpt: z.preprocess(emptyToUndefined, z.string().optional()),
      // Empty until the link autofill has run, so a missing or blank cover
      // collapses to undefined rather than failing validation.
      coverImage: z.preprocess(
        (value) =>
          value && typeof value === 'object' && 'src' in value && value.src
            ? value
            : undefined,
        z
          .object({
            src: image(),
            alt: z.preprocess(emptyToUndefined, z.string().optional()),
            credit: optionalText,
          })
          .optional(),
      ),
      relatedArtists: z.preprocess(
        (value) => (Array.isArray(value) ? value.filter(Boolean) : value),
        z.array(reference('artists')).default([]),
      ),
      /** Set when the piece itself lives elsewhere, e.g. a press pickup. */
      externalUrl: optionalUrl,
      /** Set while the link autofill is pending; the automation clears it. */
      autofill: z.boolean().default(false),
      draft: z.boolean().default(false),
    }),
  // body is the Markdoc body of the file.
});

/** Schema only for now — no UI is built against this yet. */
const liveDates = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml}', base: './src/content/live-dates' }),
  schema: z.object({
    artist: reference('artists'),
    date: z.coerce.date(),
    venue: z.string(),
    city: z.string(),
    country: z.string(),
    ticketUrl: optionalUrl,
    soldOut: z.boolean().default(false),
    festivalName: optionalText,
  }),
});

/**
 * The fixed marketing text, one file per Keystatic singleton under
 * src/content/pages. Each collection holds exactly one entry, read with
 * getEntry(). Required fields fail the build when missing or blank.
 */
const required = z.string().trim().min(1);

const pageAbout = defineCollection({
  loader: glob({ pattern: 'about.mdoc', base: './src/content/pages' }),
  schema: ({ image }) =>
    z.object({
      intro: required,
      teamHeading: required,
      team: z
        .array(
          z.object({
            name: required,
            role: optionalText,
            photo: image(),
            photoAlt: required,
            photoCredit: optionalCredit,
            bio: required,
          }),
        )
        .min(1),
      partnersHeading: required.default('Partners'),
      partners: z
        .array(
          z.object({
            name: required,
            logo: image(),
            url: optionalUrl,
            keepColours: z.boolean().default(false),
          }),
        )
        .default([]),
      contactLabel: required,
    }),
  // The About text is the Markdoc body of the file.
});

const pageHome = defineCollection({
  loader: glob({ pattern: 'home.yaml', base: './src/content/pages' }),
  schema: z.object({
    eyebrow: required,
    headline: required,
    rosterHeading: required,
    tickerEnabled: z.boolean().default(true),
    aboutBody: z.string().optional(),
  }),
});

const pageSeo = defineCollection({
  loader: glob({ pattern: 'seo.yaml', base: './src/content/pages' }),
  schema: z.object({
    home: required,
    about: required,
    news: required,
  }),
});

const siteSettings = defineCollection({
  loader: glob({ pattern: 'site.yaml', base: './src/content/pages' }),
  schema: z.object({
    contactEmail: z.email(),
    footerText: required,
    footerLocation: required,
    background: z.enum(BACKGROUND_VALUES).default(DEFAULT_BACKGROUND),
    backgroundAllSections: z.boolean().default(true),
  }),
});

export const collections = {
  artists,
  news,
  liveDates,
  pageAbout,
  pageHome,
  pageSeo,
  siteSettings,
};
