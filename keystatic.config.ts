import { config, collection, fields, singleton } from '@keystatic/core';
import { BACKGROUNDS, DEFAULT_BACKGROUND } from './src/lib/backgrounds';

/**
 * Image paths are stored relative to the entry file so Astro's `image()`
 * schema helper can resolve them and optimise them at build time. Entries
 * live at `src/content/<collection>/*.mdoc`, so the path back to
 * `src/assets/images/` is two levels up.
 */
const imageDirectory = (name: string) => ({
  directory: `src/assets/images/${name}`,
  publicPath: `../../assets/images/${name}/`,
});

/** Some shots have no credit to give; leave blank to omit the credit line. */
const creditField = fields.text({
  label: 'Photographer credit',
  description: 'Rendered wherever this shot appears. Optional.',
});

const altField = fields.text({
  label: 'Alt text',
  description: 'Describe the image for screen readers and search. Required.',
  validation: { isRequired: true },
});

/**
 * A named person reachable by email. The name becomes the visible link text
 * and the email becomes the mailto target, so both are needed for the link to
 * render at all — leave the name blank to omit the contact entirely.
 */
const contactField = (label: string, description: string) =>
  fields.object(
    {
      name: fields.text({ label: 'Name' }),
      email: fields.text({
        label: 'Email',
        description: 'The name is shown; this is where it links to.',
      }),
    },
    { label, description },
  );

/**
 * Heavy files (hi-res originals, riders, plots) are not committed to the repo.
 * Store either a bare key resolved against the R2 bucket, or a full URL.
 */
const assetRefField = (label: string, description: string) =>
  fields.text({
    label,
    description: `${description} Either a path in the files bucket (e.g. nova-halle/tech-rider.pdf) or a full URL.`,
  });

const seoDescription =
  'The text Google and link previews (WhatsApp, Slack and so on) show for this page. Aim for about 150 characters.';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default config({
  storage: {
    kind: 'github',
    repo: { owner: 'elsewisemgmt', name: 'elsewise' },
  },

  ui: {
    brand: { name: 'Elsewise' },
    navigation: {
      Roster: ['artists'],
      Publishing: ['news'],
      Live: ['liveDates'],
      Site: ['about', 'homepage', 'seo', 'siteSettings'],
    },
  },

  collections: {
    artists: collection({
      label: 'Artists',
      slugField: 'name',
      path: 'src/content/artists/*',
      format: { contentField: 'longBio' },
      entryLayout: 'content',
      columns: ['name', 'status'],
      schema: {
        name: fields.slug({
          name: { label: 'Name', validation: { isRequired: true } },
          slug: { description: 'Used in the page URL: /artists/<slug>' },
        }),
        tagline: fields.text({
          label: 'Tagline',
          description: 'One line. Shown on the roster grid hover state.',
          validation: { isRequired: true },
        }),
        shortBio: fields.text({
          label: 'Short bio',
          multiline: true,
          description: '100 words maximum. Used in listings and press kits.',
          validation: { isRequired: true },
        }),
        longBio: fields.markdoc({ label: 'Long bio' }),
        role: fields.text({
          label: 'Roles',
          description: 'e.g. Pianist | Producer | Live Set Artist',
        }),
        genres: fields.array(fields.text({ label: 'Genre' }), {
          label: 'Genres',
          itemLabel: (props) => props.value,
          validation: { length: { min: 1 } },
        }),
        atAGlance: fields.array(
          fields.object({
            heading: fields.text({
              label: 'Heading',
              validation: { isRequired: true },
            }),
            items: fields.array(
              fields.object({
                label: fields.text({ label: 'Label (bold, optional)' }),
                text: fields.text({
                  label: 'Text',
                  multiline: true,
                  description: 'Wrap titles in *asterisks* for italics.',
                  validation: { isRequired: true },
                }),
              }),
              {
                label: 'Items',
                itemLabel: (props) =>
                  props.fields.label.value || props.fields.text.value,
              },
            ),
          }),
          {
            label: 'At a glance',
            description:
              'Headed lists of releases, highlights and education shown beside the bio.',
            itemLabel: (props) => props.fields.heading.value,
          },
        ),
        status: fields.select({
          label: 'Status',
          options: [
            { label: 'Active', value: 'active' },
            { label: 'Associate', value: 'associate' },
            { label: 'Archived', value: 'archived' },
          ],
          defaultValue: 'active',
        }),

        heroImage: fields.object(
          {
            src: fields.image({
              label: 'Hero image',
              ...imageDirectory('artists'),
              validation: { isRequired: true },
            }),
            alt: altField,
            credit: creditField,
          },
          { label: 'Hero image' },
        ),
        imageFocus: fields.text({
          label: 'Photo focus',
          description:
            'Where to centre the photo in its frame, as horizontal% vertical%, e.g. 50% 30%. Leave empty for the default (50% 35%).',
        }),
        pressShots: fields.array(
          fields.object({
            src: fields.image({
              label: 'Press shot',
              ...imageDirectory('artists'),
              validation: { isRequired: true },
            }),
            alt: altField,
            credit: creditField,
            hiRes: assetRefField('Hi-res original', 'For press and print use.'),
          }),
          {
            label: 'Press shots',
            itemLabel: (props) => props.fields.credit.value || 'Press shot',
          },
        ),

        logo: fields.object(
          {
            src: fields.image({ label: 'Logo', ...imageDirectory('artists') }),
            alt: altField,
          },
          { label: 'Logo' },
        ),
        logoKeepColours: fields.checkbox({
          label: 'Keep logo colours',
          description: 'Logos are shown in white on the roster card hover unless this is ticked.',
          defaultValue: false,
        }),

        // Every artist link belongs here and nowhere else.
        links: fields.object(
          {
            spotify: fields.url({ label: 'Spotify' }),
            appleMusic: fields.url({ label: 'Apple Music' }),
            bandcamp: fields.url({ label: 'Bandcamp' }),
            instagram: fields.url({ label: 'Instagram' }),
            youtube: fields.url({ label: 'YouTube' }),
            tiktok: fields.url({ label: 'TikTok' }),
            website: fields.url({ label: 'Website' }),
          },
          {
            label: 'Links',
            description:
              'The only place an artist URL may live. Every link list on the site reads from here.',
          },
        ),

        manager: contactField(
          'Manager',
          'Shown on the roster hover state and on the artist page.',
        ),
        bookingAgent: contactField('Booking agent', 'Shown on the artist page.'),

        techRider: assetRefField('Tech rider', 'Sent to production managers.'),
        stagePlot: assetRefField('Stage plot', 'Sent to production managers.'),
        bookingTerritories: fields.text({
          label: 'Booking territories',
          description: 'e.g. Benelux, DE, UK',
        }),

        order: fields.integer({
          label: 'Order',
          description: 'Lower numbers sort first on the roster.',
          defaultValue: 0,
        }),
      },
    }),

    news: collection({
      label: 'News',
      slugField: 'title',
      path: 'src/content/news/*',
      format: { contentField: 'body' },
      entryLayout: 'content',
      columns: ['title', 'date'],
      schema: {
        title: fields.slug({
          name: { label: 'Title', validation: { isRequired: true } },
          slug: { description: 'Used in the page URL: /news/<slug>' },
        }),
        date: fields.date({
          label: 'Date',
          validation: { isRequired: true },
          defaultValue: { kind: 'today' },
        }),
        excerpt: fields.text({
          label: 'Excerpt',
          description: 'Filled in automatically from the link when left empty.',
          multiline: true,
        }),
        body: fields.markdoc({ label: 'Body' }),
        coverImage: fields.object(
          {
            src: fields.image({
              label: 'Cover image',
              ...imageDirectory('news'),
            }),
            alt: fields.text({
              label: 'Alt text',
              description: 'Describe the image for screen readers and search.',
            }),
            credit: fields.text({ label: 'Photographer credit' }),
          },
          { label: 'Cover image' },
        ),
        relatedArtists: fields.array(
          fields.relationship({ label: 'Artist', collection: 'artists' }),
          { label: 'Related artists', itemLabel: (props) => props.value ?? 'Artist' },
        ),
        externalUrl: fields.url({
          label: 'External URL',
          description:
            'For press pickups that live on someone else’s site. Can be used to fill in the post automatically (see “Fill in from link”).',
        }),
        autofill: fields.checkbox({
          label: 'Fill in from link',
          description:
            'When ticked and a link is set, the title, date, summary, cover image and related artists are filled in from the link shortly after saving. The title and date are replaced; other fields are only filled if empty. Unticks itself when done.',
          defaultValue: true,
        }),
        draft: fields.checkbox({ label: 'Draft', defaultValue: false }),
      },
    }),

    liveDates: collection({
      label: 'Live dates',
      slugField: 'label',
      path: 'src/content/live-dates/*',
      format: { data: 'yaml' },
      columns: ['label', 'date'],
      schema: {
        label: fields.slug({
          name: {
            label: 'Label',
            description: 'Internal reference, e.g. "Nova Halle at Paradiso".',
            validation: { isRequired: true },
          },
        }),
        artist: fields.relationship({
          label: 'Artist',
          collection: 'artists',
          validation: { isRequired: true },
        }),
        date: fields.date({ label: 'Date', validation: { isRequired: true } }),
        venue: fields.text({ label: 'Venue', validation: { isRequired: true } }),
        city: fields.text({ label: 'City', validation: { isRequired: true } }),
        country: fields.text({ label: 'Country', validation: { isRequired: true } }),
        ticketUrl: fields.url({ label: 'Ticket URL' }),
        soldOut: fields.checkbox({ label: 'Sold out', defaultValue: false }),
        festivalName: fields.text({ label: 'Festival name' }),
      },
    }),
  },

  singletons: {
    about: singleton({
      label: 'About page',
      path: 'src/content/pages/about',
      format: { contentField: 'body' },
      entryLayout: 'content',
      schema: {
        intro: fields.text({
          label: 'Intro line',
          description: 'The large opening line at the top of the About page.',
          multiline: true,
          validation: { isRequired: true },
        }),
        body: fields.markdoc({
          label: 'Text',
          description:
            'The main About text. Leave a blank line between paragraphs. Bold, italics and links are supported.',
          options: {
            heading: false,
            blockquote: false,
            orderedList: false,
            unorderedList: false,
            table: false,
            divider: false,
            codeBlock: false,
            image: false,
          },
        }),
        teamHeading: fields.text({
          label: 'Team heading',
          description:
            'The heading above the people, e.g. "Team".',
          defaultValue: 'Founder',
          validation: { isRequired: true },
        }),
        team: fields.array(
          fields.object({
            name: fields.text({
              label: 'Name',
              validation: { isRequired: true },
            }),
            role: fields.text({
              label: 'Role',
              description:
                'e.g. Founder. Shown under the name.',
            }),
            photo: fields.image({
              label: 'Photo',
              description: 'A portrait works best.',
              ...imageDirectory('about'),
              validation: { isRequired: true },
            }),
            photoAlt: fields.text({
              label: 'Photo description',
              description:
                'Describe the photo for screen readers, e.g. "Portrait of Jane Doe". Required.',
              validation: { isRequired: true },
            }),
            photoCredit: fields.text({
              label: 'Photographer credit',
              description:
                'The photographer\'s name only, e.g. "Jane Doe". "Photo:" is added automatically. Optional.',
            }),
            bio: fields.text({
              label: 'Bio',
              description:
                'Leave a blank line between paragraphs. Wrap titles in *asterisks* for italics.',
              multiline: true,
              validation: { isRequired: true },
            }),
          }),
          {
            label: 'People',
            description:
              'One person is shown as a single portrait with text beside it. Two or more are shown as a grid of cards.',
            itemLabel: (props) => props.fields.name.value || 'Person',
          },
        ),
        partnersHeading: fields.text({
          label: 'Partners heading',
          description: 'The small heading above the partner logos.',
          defaultValue: 'Partners',
          validation: { isRequired: true },
        }),
        partners: fields.array(
          fields.object({
            name: fields.text({
              label: 'Name',
              description: 'Used for the tooltip on hover and for screen readers.',
              validation: { isRequired: true },
            }),
            logo: fields.image({
              label: 'Logo',
              description:
                'SVG or PNG with a transparent background works best. Logos are shown in white unless "Keep original colours" is ticked; a logo on a solid background box would turn into a white rectangle.',
              directory: 'src/assets/images/about/partners',
              publicPath: '../../assets/images/about/partners/',
              validation: { isRequired: true },
            }),
            url: fields.url({
              label: 'Link',
              description: 'Optional. Makes the logo a link that opens in a new tab.',
            }),
            keepColours: fields.checkbox({
              label: 'Keep original colours',
              description:
                'Tick to show the logo in its own colours instead of white.',
              defaultValue: false,
            }),
          }),
          {
            label: 'Partners',
            description:
              'Logos shown below the team on the About page. Leave empty to hide the section.',
            itemLabel: (props) => props.fields.name.value || 'Partner',
          },
        ),
        contactLabel: fields.text({
          label: 'Contact line',
          description:
            'The line above the email address in the Contact block, e.g. "Management enquiries".',
          defaultValue: 'Management enquiries',
          validation: { isRequired: true },
        }),
      },
    }),

    homepage: singleton({
      label: 'Homepage',
      path: 'src/content/pages/home',
      format: { data: 'yaml' },
      schema: {
        eyebrow: fields.text({
          label: 'Small line above the headline',
          validation: { isRequired: true },
        }),
        headline: fields.text({
          label: 'Headline',
          description: 'The large line at the top of the homepage.',
          validation: { isRequired: true },
        }),
        rosterHeading: fields.text({
          label: 'Roster heading',
          description: 'The small heading above the list of artists.',
          validation: { isRequired: true },
        }),
        aboutBody: fields.text({
          label: 'About text (homepage)',
          description: 'Shown under the About intro on the homepage.',
          multiline: true,
        }),
        tickerEnabled: fields.checkbox({
          label: 'Show partner ticker',
          description: 'Scrolls the partner logos from the About page on the homepage. Hidden when there are no partners.',
          defaultValue: true,
        }),
      },
    }),

    seo: singleton({
      label: 'Search & link previews',
      path: 'src/content/pages/seo',
      format: { data: 'yaml' },
      schema: {
        home: fields.text({
          label: 'Homepage description',
          description: seoDescription,
          multiline: true,
          validation: { isRequired: true },
        }),
        about: fields.text({
          label: 'About page description',
          description: seoDescription,
          multiline: true,
          validation: { isRequired: true },
        }),
        news: fields.text({
          label: 'News page description',
          description: seoDescription,
          multiline: true,
          validation: { isRequired: true },
        }),
      },
    }),

    siteSettings: singleton({
      label: 'Site settings',
      path: 'src/content/pages/site',
      format: { data: 'yaml' },
      schema: {
        contactEmail: fields.text({
          label: 'Contact email',
          description: 'Shown in the footer and in the Contact block on the About page.',
          validation: { isRequired: true, pattern: { regex: emailPattern, message: 'Enter a valid email address.' } },
        }),
        footerText: fields.text({
          label: 'Footer text',
          description: 'Shown after the © and the current year.',
          defaultValue: 'Elsewise. All rights reserved.',
          validation: { isRequired: true },
        }),
        footerLocation: fields.text({
          label: 'Footer location',
          defaultValue: 'Amsterdam',
          validation: { isRequired: true },
        }),
        background: fields.select({
          label: 'Animated background',
          description: 'The subtle animation behind the pages.',
          options: BACKGROUNDS,
          defaultValue: DEFAULT_BACKGROUND,
        }),
        backgroundAllSections: fields.checkbox({
          label: 'Background on all sections',
          description: 'Also show it behind the tinted and light sections (drawn dark on light sections).',
          defaultValue: true,
        }),
      },
    }),
  },
});
