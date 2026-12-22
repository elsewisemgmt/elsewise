# Elsewise

Roster and portfolio site for Elsewise, a future-forward management agency
based in Amsterdam. The site exists to make the roster legible to promoters,
press, festivals and sync supervisors, and to publish news about the acts.

- **Production:** https://elsewisemgmt.com (live)
- **Worker address:** https://elsewise.cedric-c3e.workers.dev (secondary; still
  serves the same Worker)
- **CMS:** `/keystatic` — saving commits to `main` and deploys automatically

---

## Stack

| Piece | Choice | Why |
| --- | --- | --- |
| Framework | Astro 7, static output, TypeScript (strict) | Ships zero JS on public pages by default |
| CMS | Keystatic, GitHub storage mode | Editors commit to the repo; no database, no vendor lock |
| Host | Cloudflare Workers with static assets | Not Pages — Cloudflare points new projects at Workers |
| Type | Archivo, self-hosted via Fontsource | No requests to Google |
| React | Admin route only | The Keystatic UI needs it; nothing public does |

### Why this is not a pure static build

Keystatic's GitHub mode needs two server routes: the admin UI and the GitHub
App OAuth handshake. The Keystatic integration injects both with
`prerender: false`, so they run on the Worker while **every public page stays
prerendered** and is served from static assets.

```
/                            prerendered file
/artists/[slug]              prerendered file
/news/[slug]                 prerendered file
/about                       prerendered file
/keystatic/[...params]       Worker  (React, admin only)
/api/keystatic/[...params]   Worker  (OAuth + commits)
```

The built homepage contains **no `<script>` tags**. React ships only in the
chunks the admin route loads.

---

## Running locally

```bash
npm install
npm run dev          # http://127.0.0.1:4321
```

Other commands:

```bash
npm run check           # typecheck .astro and .ts files
npm run build           # production build into dist/
npm run preview         # preview the static build (Astro's own server)
npm run preview:worker  # build, then serve through the real Worker runtime
npm run deploy          # build and deploy to Cloudflare
```

Use `preview:worker` rather than `preview` when you need to check anything
that touches the Worker — the Keystatic routes, headers, or redirects.

---

## Deploying

Deploys happen automatically: **push to `main` and Cloudflare rebuilds**, which
is what makes Keystatic's GitHub mode worth having. An editor saving a post
commits to the repo, which triggers a build, and the change is live in about 2
minutes with the build cache (about 9 minutes when the cache is empty) with no
developer involved. See [Build cache](#build-cache).

To deploy by hand (useful when debugging the build):

```bash
npm run deploy
```

### Build cache

Workers Builds' build cache is enabled in the Cloudflare dashboard (Worker →
Settings → Build → Build cache). It caches dependencies and Astro's generated
images (`node_modules/.astro`), so unchanged images are reused ("reused cache
entry" in the build log) and only new or changed photos are encoded.

- A build takes about 2 minutes with the cache and about 9 minutes when it is
  empty (the first build, or after 7 days without one). Cloudflare purges the
  cache after 7 days unused (max 10 GB).
- If builds become slow again: cap AVIF widths (~1600px, WebP above), shrink
  very large originals to ~3000px, or build in GitHub Actions.

### Deployment status

Last verified 2026-12-19.

| # | Item | Status |
| --- | --- | --- |
| 1 | Workers Builds connected to `elsewisemgmt/elsewise` | ✅ Done — a push to `main` is live in about 2 minutes (about 9 with an empty build cache) |
| 2 | Keystatic production secrets | ✅ Done — `/api/keystatic/github/login` redirects to GitHub |
| 3 | `elsewisemgmt.com` pointed at the Worker | ✅ Done — see [The domain](#the-domain) |
| 4 | Heavy-file hosting (R2 / `files.elsewisemgmt.com`) | ⏸ Parked — see [Images and heavy files](#images-and-heavy-files) |

### The domain

`elsewisemgmt.com` is live on the Worker.

- **DNS** is hosted on Cloudflare (Free plan). A Worker custom domain requires
  the zone to be on Cloudflare.
- **Apex** `elsewisemgmt.com` is a Worker custom domain, declared under
  `routes` in `wrangler.jsonc` so every deploy keeps it attached.
- **www** `www.elsewisemgmt.com` is a proxied placeholder record with a
  Cloudflare Redirect Rule (301 to the apex, path and query kept). It is not a
  Worker custom domain.
- **Email** stays on **Google Workspace** (MX `smtp.google.com`); its records
  were carried over unchanged.
- **Registration** is still at AWS. Only DNS hosting moved; billing and
  renewals are unchanged.
- **CMS sign-in** works on the real domain: the Keystatic GitHub App has the
  `https://elsewisemgmt.com/api/keystatic/github/oauth/callback` callback URL
  (the `workers.dev` one is kept too).
- **HTTPS** is enforced: Cloudflare "Always Use HTTPS" is on, so `http://`
  redirects to `https://`.

Remaining:

- Delete the Route 53 hosted zone (~$0.50/month) after about a week of stable
  operation.
- Optionally transfer the registration to Cloudflare Registrar.
- Optionally disable the `workers.dev` address now that Keystatic sign-in
  works on the real domain. This also means removing `"workers_dev": true`
  from `wrangler.jsonc`.

Rollback, while the Route 53 zone still exists: restore the four AWS
nameservers at the registrar (AWS → Route 53 → Registered domains →
`elsewisemgmt.com` → Edit name servers).

---

## Adding content

Go to `/keystatic` and sign in with GitHub. Saving writes a commit to the repo,
which triggers a rebuild.

To edit locally instead, run `npm run dev` and open
`http://127.0.0.1:4321/keystatic`.

### Artists

Everything is editable in Keystatic. Two fields are enforced by the schema
rather than by convention, and the build **fails** without them:

- **Alt text** on every image. An artist cannot be published with an
  undescribed hero image.
- **Photographer credit** on the hero image and every press shot. Crediting is
  a contractual obligation, so the credit is required and is rendered wherever
  the shot appears.

Two more rules worth knowing:

- **Every artist link belongs in the `links` object and nowhere else.** Every
  rendered link list on the site reads from it, so a wrong handle is fixed in
  one place. Do not put URLs in the bio.
- **`shortBio` is capped at 100 words**, counted rather than approximated by
  character length. Longer copy belongs in the long bio, which is the body of
  the entry and has no limit.

### News

`relatedArtists` is a real content-collection reference, so a typo in an
artist slug fails the build instead of rendering a dead link. Set
`externalUrl` when the piece lives on someone else's site and this entry is
only a pointer to it. `draft: true` posts are visible in `npm run dev` and are
never published.

A post is only shown on the site when it has a title, summary (`excerpt`),
cover image and cover alt text. Anything missing any of these is hidden.

#### Adding a post from a link

1. Create a news post and type a short working title. It becomes the URL.
2. Paste the link into **External URL** and keep **Fill in from link** ticked.
3. Save.

Within a couple of minutes a GitHub Action fills in the title, date, summary,
cover image (with credit), alt text and related artists from the page's
preview data, then unticks **Fill in from link**. The title and date are
replaced; everything else is only filled in if it is empty.

- Social links (Instagram, Facebook, TikTok, X, Threads) can't be read
  automatically, and Bandcamp blocks automated requests with a bot check.
  Fill those posts in by hand.
- Spotify artist pages give a thin summary ("Artist · 67K monthly
  listeners"); link to the release itself where possible.
- If the link can't be read, nothing is filled in, the box is unticked and
  GitHub emails the person who saved. Fix the link or fill the post in by
  hand. Tick the box again and save to retry.
- This causes two deploys: one when you save (the incomplete post stays
  hidden) and one after the Action fills it in. The post appears after the
  second.
- To run it locally, use `npm run unfurl` (add `-- --dry-run` to preview
  without writing anything).
- To re-read only the summary of existing posts, overwriting what is there:
  `npm run unfurl -- --refresh-excerpt src/content/news/<slug>.mdoc`.

### Editing site text

The fixed text on the site lives under **Site** in the Keystatic sidebar. Saving
commits to `main` and the live site updates in about 2 minutes.

- **About page:** the large intro line, the main text (blank line between
  paragraphs; bold, italics and links work), the team heading, the people and
  the line above the email in the Contact block.
- **Homepage:** the small line above the headline, the headline and the roster
  heading.
- **Search & link previews:** the descriptions Google and link previews
  (WhatsApp, Slack) show for the homepage, About and News pages. Aim for about
  150 characters.
- **Site settings:** the contact email (used in the footer and on the About
  page), the footer text and the footer location.

Team members on the About page: with one person the page shows a single
portrait with the bio beside it (the founder layout, no name line). With two or
more it becomes a two-column grid of cards with name, role and bio. Change the
team heading from "Founder" to e.g. "Team" when more people are added. In a bio,
leave a blank line between paragraphs and wrap words in `*asterisks*` for italics.

Partners on the About page: add them under **Partners** in the About page
editor, below the people. Each partner has a name (shown as a tooltip on hover
and read by screen readers), a logo, an optional link (opens in a new tab) and a
"Keep original colours" tick box. Use an SVG or PNG with a transparent
background. Logos are shown in white at reduced opacity (full opacity on hover)
so a mixed set looks consistent; tick "Keep original colours" for a logo that
must stay in its own colours. A logo on a solid background box would turn into a
white rectangle. The list ships empty, and the whole Partners section (heading
included) is hidden while it is empty.

Files are stored in `src/content/pages/` and the schemas are in
`src/content.config.ts`.

### Live dates

The schema exists and validates, but **nothing renders it yet**. Entries added
now will be picked up when the live dates UI is built.

Fields available today: artist, date, venue, city, country, ticket URL, sold
out, festival name, plus an internal label that is not shown on the site.

#### To do (planned)

Display options (can be combined):

- **Artist page "Upcoming shows"**, in the At a glance sidebar or under the bio.
  One row per show: date, venue, city/country, festival tag when set, and a
  "Tickets" button or "Sold out" label. Hidden when there are none. Most useful
  for promoters and press.
- **A `/live/` page** listing all upcoming shows across the roster, grouped by
  month, with artist names linking to their pages. The nav item only appears
  when there are upcoming dates.
- **Optional homepage "Next shows" strip** with the next 3-5 dates.

Past shows: pages are prerendered, so "upcoming" is decided at build time and a
show can linger after it happens if nothing is rebuilt. Options:

- A small client-side script that hides past dates on page load (recommended;
  free).
- A nightly scheduled rebuild triggered from GitHub (about 2 minutes with
  the build cache).
- Both.

Past shows could instead move to a "Past shows" list on the artist page, as a
track record for bookers, rather than being hidden.

Importing dates from Bandsintown:

- **Fetch at build time (recommended).** Each build pulls every artist's
  upcoming shows from the Bandsintown API and merges them with dates entered by
  hand in Keystatic. Needs a Bandsintown artist ID field per artist. Combined
  with the nightly scheduled rebuild (see past shows above), dates are at most
  a day old. If Bandsintown is unreachable, the build still succeeds and shows
  the hand-entered dates.
- **Nightly GitHub Action (alternative).** Works like the news fill-in Action
  and writes Bandsintown dates into Keystatic live-date entries. Every date is
  visible and editable in Keystatic, but it adds commits and makes changed or
  cancelled shows harder to keep in sync.
- **Bandsintown widget (not recommended).** It is a third-party script with its
  own styling and tracking, and the site deliberately has no third-party
  scripts.

To check when picked up:

- The current Bandsintown API terms and how to get an `app_id`.
- Each artist's Bandsintown profile must be kept up to date. Anything missing
  gets a manual Keystatic entry, so both sources are supported.
- Ticket links go via Bandsintown's redirect unless overridden by hand.
- Songkick's API is closed to new applicants.

Cost: free (the API is free; the nightly rebuild is about 2 minutes a day).

Open decisions: which display(s) to build, hide past shows vs a "Past shows"
list, and Bandsintown import (build-time vs nightly sync).

---

## Images and heavy files

Two separate paths, deliberately:

**Display images** live in `src/assets/images/` and are committed. Astro
optimises them at build time into responsive AVIF and WebP; no raw press shot
is ever served at full resolution. Always use `<Picture>` with `widths` and
`sizes`.

**Heavy files** — hi-res originals, tech riders, stage plots — are *not*
committed and are **currently not hosted at all**. Press kits and riders are
available **on request by email**. No content entry references a heavy file
today, so no download links render on the site.

The plumbing is kept for later. The schema accepts a reference per press shot
(`hiRes`) and per artist for `techRider` and `stagePlot`, and the artist page
renders a download link when one is set. A reference is either:

- a bare key, e.g. `nova-halle/tech-rider.pdf`, resolved against the provider
- or a full URL, which is passed through

`src/lib/assets.ts` is the only place that turns a reference into a URL. Its
`ASSET_PROVIDER` is still `'r2'`, pointing at `files.elsewisemgmt.com`, which
does not exist yet: **do not add heavy-file references until a provider is
live**, or the links will 404.

### Options when this is picked up again

- **R2** (current default in code). Needs R2 enabled on the Cloudflare account
  (`wrangler r2 bucket create` returns code 10042 until it is), a bucket
  `elsewise-files`, and the custom domain `files.elsewisemgmt.com` — which
  requires the zone on Cloudflare first. 10 GB free, no egress fees.
- **Google Drive** (already paid for via Workspace). Set
  `ASSET_PROVIDER = 'drive'`; Drive *share* links are already normalised to
  direct-download links, so no schema change or content migration. Use a
  **Shared Drive** so files survive staff changes, and check the Workspace
  admin allows "anyone with the link" sharing. Caveats: files must be public,
  files over ~100 MB hit Drive's virus-scan interstitial instead of
  downloading, popular files can hit Drive's download quota, and the
  `uc?export=download` endpoint is not an official API. Linking a per-artist
  press-kit *folder* avoids most of this. Serving files through a Worker route
  with a service account would fix all of it, and keep files private, at the
  cost of real build work.

---

## Favicon and link previews

`npm run brand:assets` (`scripts/generate-brand-assets.mjs`) generates
`public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and `og-default.png`
from `src/assets/brand/elsewise-logo.svg`. Re-run it after changing the logo and
commit the output.

Link previews (WhatsApp, iMessage, Slack etc.) use Open Graph tags from
`src/layouts/BaseLayout.astro`:

- **Artist pages** use `/og/artists/<slug>.jpg`, generated at build time by
  `src/pages/og/artists/[slug].jpg.ts`: the hero photo, fitted and uncropped, on
  the dark brand background (1200×630).
- **News posts** use a 1200×630 crop of their cover image.
- **Other pages** use `og-default.png`.

Messaging apps cache previews, so a changed image may take time to show for a
link that was already shared.

---

## Keystatic GitHub App

Keystatic can create the App for you, but that flow converts a GitHub
app-manifest and then **writes the credentials into `.env` on disk**. It needs
`fs`, so Keystatic ships it only in its Node build. Under the Cloudflare
adapter the API route runs in workerd and refuses:

> The Keystatic API route is running in a non-Node.js environment which does
> not support GitHub App creation

So run the setup step with the adapter dropped for one session:

```bash
npm run setup:github-app     # KEYSTATIC_SETUP=1 astro dev
```

1. Open `http://127.0.0.1:4321/keystatic` and click **Sign in with GitHub**.
2. When it asks for your deployed project URL, give
   `https://elsewisemgmt.com`. It goes into the App's callback URLs, so filling
   it in now saves adding it by hand. Add the `workers.dev` URL
   (`https://elsewise.cedric-c3e.workers.dev`) as an extra callback.
3. Approve the App and install it on `elsewisemgmt/elsewise`.
4. Keystatic writes `.env` itself. Check the four values landed.
5. Stop it and go back to `npm run dev`.

`setup:github-app` is **only** for this step. It is not how the site runs or
deploys — normal dev keeps the adapter so local behaviour matches production.

### Creating the App by hand instead

Nothing above is magic; the flow just submits a manifest. To do it yourself at
**Settings → Developer settings → GitHub Apps → New**, match these exactly:

- **Callback URLs** — `http://127.0.0.1:4321/api/keystatic/github/oauth/callback`,
  and the same path on `https://elsewisemgmt.com` and the `workers.dev` URL
- **Request user authorization (OAuth) during installation** — checked
- **Webhook → Active** — unchecked
- **Repository permissions** — Contents: *Read and write*; Metadata:
  *Read-only*; Pull requests: *Read-only*

Then generate a client secret, install the App on the repo, and write `.env`
yourself. `KEYSTATIC_SECRET` is not from GitHub — it is any random string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The App **slug** is the last segment of its public page URL
(`github.com/apps/<slug>`), which is what `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`
wants.

### Production

Three of the four are secrets:

```bash
npx wrangler secret put KEYSTATIC_GITHUB_CLIENT_ID
npx wrangler secret put KEYSTATIC_GITHUB_CLIENT_SECRET
npx wrangler secret put KEYSTATIC_SECRET
```

`PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` is inlined into the admin bundle at build
time, so it must be set as a **build-time** variable in the Workers Builds
settings, not as a secret.

A missing callback URL is the cause of `redirect_uri not associated`: add the
production origin (`https://elsewisemgmt.com`) to the App.

---

## Troubleshooting

**`npm run dev` says "Dev server process exited before becoming ready"**

Should no longer happen. It was a Vite dep-optimizer race: Keystatic's API
entrypoint was discovered mid-request, Vite reoptimized and reloaded, and the
workerd dev runner did not survive the reload. It only appeared on a cold
cache, so it looked intermittent — the first run after an install failed and
the next succeeded. Fixed by prebundling those entrypoints in
`vite.optimizeDeps.include`. If something like it returns, `rm -rf
node_modules/.vite` and start again.

**`/api/keystatic/*` returns 500**

Expected until the GitHub App exists — the handler has no client ID or secret
to work with. Once the four variables are set it returns a 307 redirect to
GitHub. If it 500s *with* credentials set, check them for typos first.

**Keystatic says "Expected branch to point to … Pull and try again"**

Keystatic's view is out of date: something else committed to `main` since the
page loaded, usually the news fill-in Action or a code push. Reload Keystatic
and redo the action; nothing was lost.

Astro 7 runs the dev server as a background daemon:

```bash
npx astro dev status
npx astro dev logs     # the error you actually want is usually here
npx astro dev stop
```

## Project structure

```
src/
  assets/images/      committed display images, optimised at build
  components/         ArtistCard, ArtistLinks
  content/            artists/*.mdoc  news/*.mdoc  live-dates/*.yaml
  content.config.ts   zod schemas — the contract for all content
  layouts/            BaseLayout
  lib/assets.ts       heavy-file URL resolution (parked; R2 default)
  pages/              routes
  scripts/reveal.ts   scroll reveal, dependency-free
  styles/global.css   design tokens and the type scale
keystatic.config.ts   CMS schema, mirrors content.config.ts
wrangler.jsonc        Worker + static assets config
```

Content is defined **twice**, in `content.config.ts` (zod, validates the build)
and `keystatic.config.ts` (the editing UI). They must be changed together —
Keystatic decides what an editor can enter, zod decides what the site accepts.

---

## Accessibility

Not a later pass:

- Semantic HTML; the roster is `<article>` elements, not clickable `<div>`s.
- Alt text is a required schema field, enforced at build.
- Hover-revealed information is visible on touch and mirrored on
  `:focus-within`, so hover is never the only route to it.
- `:focus-visible` is styled, never removed. There is a skip link.
- `prefers-reduced-motion` opts out of reveal animations entirely.
- Content stays visible when JS does not run.

---

## SEO

- **Sitemap:** `@astrojs/sitemap` writes `sitemap-index.xml` and `sitemap-0.xml` at build. The filter in `astro.config.mjs` leaves out `/keystatic`, `/api` and `/og`. `public/robots.txt` allows everything and points to the sitemap.
- **Titles:** the homepage is "Elsewise - Artist Management"; every other page is "Page - Elsewise" (built in `BaseLayout.astro`).
- **Descriptions:** home, About and News come from the "Search & link previews" entry in Keystatic (`src/content/pages/seo.yaml`). An artist page builds its own: "Name - genres. Tagline. Managed by Elsewise, Amsterdam.", trimmed to 160 characters at a word boundary. A news post uses its excerpt.
- **Structured data (JSON-LD):** helpers live in `src/lib/seo.ts` and pages pass them to `BaseLayout` through the `jsonLd` prop. Home and About get Organization, artist pages get MusicGroup plus a breadcrumb, news posts get a breadcrumb.
- **Keystatic stays out of search:** `src/middleware.ts` adds `X-Robots-Tag: noindex, nofollow` to `/keystatic` and `/api/keystatic`. `robots.txt` deliberately does not block them, so search engines can see that header.
- **Writing rule:** titles and descriptions use a normal hyphen (-), never an em dash (—) or en dash (–). `BaseLayout` normalises them automatically, including in structured data.

## Not built yet

Press kits, live dates UI, contact form routing, schema.org markup and further
SEO, Bandsintown or Notion integrations. There is no analytics and there are no third-party scripts.

### Richer homepage (instead of a one-pager)

Considered turning the site into a one-pager and decided against it. Artist pages
are shareable press-kit links with their own preview images, news posts need their
own pages and links, separate pages get their own search/link-preview text (the
Keystatic "Search & link previews" entry), a single long page gets heavy on
mobile, and the About/team/partners work is page-based.

Option to revisit: keep the separate pages but add short teasers to the homepage
below the roster, each linking to its full page. That means About in brief (intro
line plus "More about Elsewise →"), a partners logo strip once there are 6+
partners, and the contact email. Reuse the existing About page Keystatic entry so
nothing is entered twice. Combines well with a Live Dates "Next shows" strip.

## Colour schemes

The site ships with six colour schemes. Mono is the one in use.

- **Paddock**: deep olive green with electric lime.
- **Canal**: dark teal with warm yellow.
- **Oxblood**: dark red-brown with pale blue.
- **Ultramarine**: deep navy with orange.
- **Concrete**: light stone grey with cobalt blue.
- **Mono**: near-black with off-white, no colour accent.

**Switching the scheme:** change `DEFAULT_SCHEME` in `src/lib/schemes.ts` (for example to `'canal'`), then rebuild. That file is also the list of scheme ids and names.

**Where the colours live:** `src/styles/global.css`, in one `[data-scheme="…"]` block per scheme. Each block sets the semantic tokens `--surface`, `--surface-raised`, `--surface-deep`, `--ink`, `--ink-muted`, `--accent`, `--on-accent`, `--accent-text`, `--line` and `--line-strong`. Below them, each scheme has a `[data-theme="alt"]` block: the contrast variant used by sections marked `theme="alt"` (such as About). Components only use these tokens, so nothing else needs editing. The footer strip uses the scheme's accent, and the focus ring (`--focus`) follows the scheme too.

**Adding a scheme:** copy an existing block (and its alt block) in `global.css`, rename it to `[data-scheme="yourname"]`, change the values, and add `{ id: 'yourname', label: 'Yourname' }` to `src/lib/schemes.ts`. Keep text contrast at 4.5:1 or better against its background, and make sure `--on-accent` text is readable on `--accent` fills.

## Animated background

A subtle animation runs behind the pages. To change it, open Keystatic and go to **Site → Site settings**:

- **Animated background**: which one to show. Dots is the one in use.
- **Background on all sections**: also show it inside tinted and light sections (drawn dark on light ones), and fade each section in from the colour above it. When off, those sections cover it and edges are hard.

The options:

- **None**: the flat surface.
- **Dots**: a fine dot grid with a ripple every few seconds.
- **Light**: three soft pools of light drifting like stage lights.
- **Grain**: animated film grain.
- **Contours**: slowly morphing topographic lines.
- **Wave**: faint horizontal lines moving like an audio waveform.
- **Mesh**: soft colour spots drifting into each other, with a hint of the accent in coloured schemes.
- **Halftone**: a tilted print dot screen whose dots swell and fade.
- **Spectrum**: thin equaliser bars pulsing along the bottom (decorative, no audio).
- **Spotlight**: a faint line grid lit around the pointer; the light wanders on touch screens.
- **Type**: a giant outlined "ELSEWISE" scrolling slowly.

**Previewing:** add `?bg=mesh` (any option above, in lower case) and/or `?bgall=0` or `?bgall=1` to a page address. This changes that page view only and saves nothing.

All options take their colours from the scheme tokens and hold still under reduced motion. The code is in `src/components/pd/Background.astro` and `src/scripts/bg/`; the list of options is `src/lib/backgrounds.ts`.
