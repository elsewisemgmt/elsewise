# Elsewise

Roster and portfolio site for Elsewise, a future-forward management agency
based in Amsterdam. The site exists to make the roster legible to promoters,
press, festivals and sync supervisors, and to publish news about the acts.

- **Live (staging):** https://elsewise.cedric-c3e.workers.dev
- **Production domain:** elsewisemgmt.com — *not yet pointed at the Worker
  (see [Deployment status](#deployment-status))*
- **CMS:** `/keystatic` — live on the staging URL; saving commits to `main`
  and deploys automatically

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
commits to the repo, which triggers a build, and the change is live in a couple
of minutes with no developer involved.

To deploy by hand (useful when debugging the build):

```bash
npm run deploy
```

### Deployment status

Last verified 2026-12-19.

| # | Item | Status |
| --- | --- | --- |
| 1 | Workers Builds connected to `elsewisemgmt/elsewise` | ✅ Done — a push to `main` is live on staging within ~2 minutes |
| 2 | Keystatic production secrets | ✅ Done — `/api/keystatic/github/login` redirects to GitHub |
| 3 | Point `elsewisemgmt.com` at the Worker | ❌ Outstanding — see below |
| 4 | Heavy-file hosting (R2 / `files.elsewisemgmt.com`) | ⏸ Parked — see [Images and heavy files](#images-and-heavy-files) |

### Pointing the domain (outstanding)

Current state: the domain is **registered at AWS** and its DNS is hosted in
**Route 53**. Email runs on **Google Workspace** (MX `smtp.google.com`). The
domain currently serves a different, older page, not this site.

A Worker custom domain requires the zone's DNS to be on Cloudflare. Route 53
cannot simply point at the Worker: a CNAME to the `workers.dev` hostname is
refused by Cloudflare, the apex cannot be a CNAME, and Route 53 ALIAS records
only target AWS resources. Cloudflare's partial (CNAME) setup would avoid
moving DNS but needs the Business plan.

The recommended route (not yet decided) is to move **DNS hosting only** to
Cloudflare (free plan) and keep the registration, billing and renewals at
AWS:

1. Cloudflare dashboard → add `elsewisemgmt.com` as a site (Free plan). It
   imports the existing records.
2. Check the import against the Route 53 hosted zone. **The Google Workspace
   records must be there before switching**: MX, SPF (TXT), DKIM
   (`google._domainkey`) and DMARC (`_dmarc`). Missing these stops email.
3. AWS → Route 53 → Registered domains → `elsewisemgmt.com` → Edit name
   servers → enter the two Cloudflare nameservers.
4. Once Cloudflare shows the zone as active, add `elsewisemgmt.com` and
   `www.elsewisemgmt.com` as custom domains on the `elsewise` Worker.
5. Add `https://elsewisemgmt.com/api/keystatic/github/oauth/callback` to the
   GitHub App's callback URLs, or CMS sign-in on the real domain fails with
   `redirect_uri not associated`.
6. Delete the Route 53 hosted zone (~$0.50/month) once everything resolves.

Moving hosting to AWS instead (Amplify, or S3 + CloudFront + Lambda) was
considered. It would keep DNS untouched but means replacing the Cloudflare
adapter and `wrangler.jsonc`, moving the Keystatic secrets, and paying for
bandwidth beyond the free allowance ($0.15/GB on Amplify, against nothing on
Workers). At current traffic both are effectively free; the deciding factor is
the migration effort.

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
- To run it locally, use `npm run unfurl` (add `-- --dry-run` to preview
  without writing anything).

### Live dates

The schema exists and validates, but **nothing renders it yet**. Entries added
now will be picked up when the live dates UI is built.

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
   `https://elsewise.cedric-c3e.workers.dev` (later, the real domain). It goes
   into the App's callback URLs, so filling it in now saves adding it by hand.
3. Approve the App and install it on `elsewisemgmt/elsewise`.
4. Keystatic writes `.env` itself. Check the four values landed.
5. Stop it and go back to `npm run dev`.

`setup:github-app` is **only** for this step. It is not how the site runs or
deploys — normal dev keeps the adapter so local behaviour matches production.

### Creating the App by hand instead

Nothing above is magic; the flow just submits a manifest. To do it yourself at
**Settings → Developer settings → GitHub Apps → New**, match these exactly:

- **Callback URLs** — `http://127.0.0.1:4321/api/keystatic/github/oauth/callback`,
  and the same path on the `workers.dev` URL and, later, `elsewisemgmt.com`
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
production origin to the App once the domain is live.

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

## Not built yet

Roster grid styling, artist page design, press kits, live dates UI, contact
form routing, SEO and schema.org markup, Bandsintown or Notion integrations.
There is no analytics and there are no third-party scripts.
