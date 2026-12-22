#!/usr/bin/env node
/**
 * Fills in news posts from their external link ("Fill in from link").
 *
 * Usage: node scripts/unfurl-news.mjs [--dry-run] [paths...]
 *        node scripts/unfurl-news.mjs --refresh-excerpt [--dry-run] paths...
 *
 * A post is processed when `externalUrl` is set and `autofill` is true. The
 * page's preview metadata (Open Graph, Twitter cards, JSON-LD, <title>) is
 * written into the post's frontmatter; the Markdoc body is never touched.
 * Whether or not it worked, `autofill` is set to false afterwards so the post
 * is not retried on every push. Exit code is 1 if any candidate failed.
 *
 * With --refresh-excerpt, only the `excerpt` of the given posts is re-read from
 * their link and overwritten, whatever `autofill` says.
 */
import { appendFileSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { isMap, parse, parseDocument, stringify } from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEWS_DIR = path.join(ROOT, 'src/content/news');
const ARTISTS_DIR = path.join(ROOT, 'src/content/artists');
const IMAGES_DIR = path.join(ROOT, 'src/assets/images/news');

const USER_AGENT =
  'Mozilla/5.0 (compatible; ElsewiseLinkPreview/1.0; +https://elsewisemgmt.com)';
const PAGE_TIMEOUT_MS = 15_000;
const IMAGE_TIMEOUT_MS = 20_000;
const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_EXCERPT = 600;
const MAX_IMAGE_WIDTH = 2400;

const SOCIAL_HOSTS = [
  'instagram.com',
  'facebook.com',
  'fb.com',
  'fb.watch',
  'tiktok.com',
  'x.com',
  'twitter.com',
  'threads.net',
];
const SOCIAL_MESSAGE =
  "social links can't be read automatically — fill this post in by hand";

const IN_ACTIONS = Boolean(process.env.GITHUB_ACTIONS);

// ---------------------------------------------------------------- helpers

const isEmpty = (v) => v == null || (typeof v === 'string' && v.trim() === '');
const collapse = (s) => s.replace(/\s+/g, ' ').trim();
const rel = (file) => path.relative(ROOT, file);

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  copy: '©',
  reg: '®',
  middot: '·',
  bull: '•',
  laquo: '«',
  raquo: '»',
};

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, ent) => {
    if (ent[0] === '#') {
      const code =
        ent[1].toLowerCase() === 'x'
          ? parseInt(ent.slice(2), 16)
          : parseInt(ent.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }
    return NAMED_ENTITIES[ent.toLowerCase()] ?? match;
  });
}

function hostMatches(hostname, domains) {
  const host = hostname.toLowerCase();
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

/** Reads a response body, throwing once it exceeds `limit` bytes. */
async function readLimited(response, limit) {
  const declared = Number(response.headers.get('content-length'));
  if (declared > limit) throw new Error(`response larger than ${limit} bytes`);
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > limit) {
      await response.body.cancel?.().catch(() => {});
      throw new Error(`response larger than ${limit} bytes`);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Fetches an https URL with redirects, a timeout and no credentials. */
async function get(url, { timeout, accept }) {
  if (new URL(url).protocol !== 'https:') throw new Error('only https links are supported');
  const response = await fetch(url, {
    redirect: 'follow',
    credentials: 'omit',
    signal: AbortSignal.timeout(timeout),
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'en',
      Accept: accept,
    },
  });
  if (new URL(response.url).protocol !== 'https:') {
    throw new Error('link redirected to a non-https address');
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

// ------------------------------------------------------- metadata parsing

function parseAttributes(tag) {
  const attrs = {};
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const m of tag.replace(/^<\w+/, '').matchAll(re)) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Flattens JSON-LD (arrays, @graph) into a list of plain nodes. */
function collectJsonLd(html) {
  const nodes = [];
  const visit = (value) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    nodes.push(value);
    if (value['@graph']) visit(value['@graph']);
  };
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    if (!/type\s*=\s*["']?application\/ld\+json/i.test(m[1])) continue;
    try {
      visit(JSON.parse(m[2].trim()));
    } catch {
      // Malformed JSON-LD is common; ignore it.
    }
  }
  return nodes;
}

function jsonLdImages(nodes) {
  const out = [];
  const add = (v) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === 'object') add(v.url ?? v.contentUrl);
  };
  nodes.forEach((n) => add(n.image));
  return out;
}

function jsonLdFirst(nodes, keys) {
  for (const key of keys) {
    for (const node of nodes) {
      if (typeof node[key] === 'string' && node[key].trim()) return node[key];
    }
  }
  return undefined;
}

function toIsoDate(value) {
  if (isEmpty(value)) return undefined;
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? undefined : v;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

/** Extracts the preview metadata we care about from an HTML document. */
export function extractMetadata(html, pageUrl) {
  const jsonLd = collectJsonLd(html);
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, '');

  const meta = {};
  for (const m of stripped.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = parseAttributes(m[0]);
    const key = (attrs.property ?? attrs.name ?? '').toLowerCase();
    if (key && !isEmpty(attrs.content) && !(key in meta)) meta[key] = attrs.content;
  }
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(stripped);
  const first = (...keys) => keys.map((k) => meta[k]).find((v) => !isEmpty(v));

  const siteName = collapse(first('og:site_name') ?? '') || undefined;

  let title = collapse(
    first('og:title', 'twitter:title') ??
      jsonLdFirst(jsonLd, ['headline', 'name']) ??
      (titleTag ? decodeEntities(titleTag[1]) : ''),
  );
  if (siteName) {
    const escaped = siteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const withoutSite = title.replace(new RegExp(`\\s+(?:\\||-|–|—)\\s+${escaped}$`, 'i'), '');
    if (withoutSite) title = withoutSite;
  }

  // Sites often cap og:description, so take the longest one on offer.
  const description = [
    meta['og:description'],
    meta['twitter:description'],
    meta.description,
    jsonLdFirst(jsonLd, ['description']),
  ]
    .map((v) => collapse(v ?? ''))
    .reduce((longest, v) => (v.length > longest.length ? v : longest));

  const imageCandidates = [
    first('og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'),
    ...jsonLdImages(jsonLd),
  ]
    .filter((v) => !isEmpty(v))
    .map((v) => {
      try {
        return new URL(v.trim(), pageUrl).href;
      } catch {
        return undefined;
      }
    })
    .filter(Boolean);

  const date =
    toIsoDate(
      first('article:published_time', 'og:published_time', 'article:published', 'music:release_date'),
    ) ?? toIsoDate(jsonLdFirst(jsonLd, ['datePublished', 'uploadDate']));

  return {
    title,
    description,
    images: [...new Set(imageCandidates)],
    date,
    siteName: siteName ?? new URL(pageUrl).hostname.replace(/^www\./i, ''),
  };
}

function truncateExcerpt(text) {
  if (text.length <= MAX_EXCERPT) return text;
  const cut = text.slice(0, MAX_EXCERPT - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const base = lastSpace > MAX_EXCERPT / 2 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,;:.\-–—]+$/, '')}…`;
}

// ------------------------------------------------------------- network

async function fetchPage(url) {
  const response = await get(url, {
    timeout: PAGE_TIMEOUT_MS,
    accept: 'text/html,application/xhtml+xml',
  });
  const type = response.headers.get('content-type') ?? '';
  if (!/\b(text\/html|application\/xhtml\+xml)\b/i.test(type)) {
    throw new Error(`not an HTML page (${type || 'no content-type'})`);
  }
  const buffer = await readLimited(response, MAX_PAGE_BYTES);
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? 'utf-8';
  let html;
  try {
    html = new TextDecoder(charset).decode(buffer);
  } catch {
    html = new TextDecoder('utf-8').decode(buffer);
  }
  return { html, finalUrl: response.url };
}

/** Downloads and re-encodes an image as JPEG. Throws if it is unusable. */
async function fetchImage(url) {
  const response = await get(url, { timeout: IMAGE_TIMEOUT_MS, accept: 'image/*' });
  const type = response.headers.get('content-type') ?? '';
  if (!/^image\//i.test(type)) throw new Error(`not an image (${type || 'no content-type'})`);
  const input = await readLimited(response, MAX_IMAGE_BYTES);
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true })
    .flatten({ background: '#111111' })
    .jpeg({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// ------------------------------------------------------------ content

async function loadArtists() {
  const artists = [];
  for (const file of await readdir(ARTISTS_DIR)) {
    if (!file.endsWith('.mdoc')) continue;
    const text = await readFile(path.join(ARTISTS_DIR, file), 'utf8');
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    const name = fm ? parse(fm[1])?.name : undefined;
    if (typeof name === 'string' && name.trim()) {
      artists.push({ slug: file.replace(/\.mdoc$/, ''), name: name.trim() });
    }
  }
  return artists;
}

function mentionedArtists(artists, text) {
  return artists
    .filter(({ name }) => {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(text);
    })
    .map((a) => a.slug);
}

/** Sets `coverImage.<key>`, creating the map when it is missing or empty. */
function setCover(doc, key, value) {
  if (!isMap(doc.get('coverImage'))) doc.set('coverImage', doc.createNode({}));
  doc.setIn(['coverImage', key], value);
}

function missingFields(data) {
  const missing = [];
  if (isEmpty(data.title)) missing.push('title');
  if (isEmpty(data.excerpt)) missing.push('excerpt');
  if (isEmpty(data.coverImage?.src)) missing.push('coverImage.src');
  if (isEmpty(data.coverImage?.alt)) missing.push('coverImage.alt');
  return missing;
}

/** Reads the preview metadata behind a post's link, or throws like `unfurl`. */
async function fetchMetadata(data) {
  const url = String(data.externalUrl).trim();
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('the link is not a valid URL');
  }
  if (hostMatches(parsed.hostname, SOCIAL_HOSTS)) throw new Error(SOCIAL_MESSAGE);

  const { html, finalUrl } = await fetchPage(url);
  const meta = extractMetadata(html, finalUrl);
  if (!meta.title) throw new Error('no title found on the page');
  if (/^(client challenge|just a moment\.*|attention required.*|access denied|robot check)$/i.test(meta.title)) {
    throw new Error('the site blocked automated access — fill this post in by hand');
  }
  return meta;
}

/**
 * Computes everything a candidate needs, or throws with a reader-friendly
 * message. Nothing is written to the document here.
 */
async function unfurl(data, artists) {
  const meta = await fetchMetadata(data);

  const needExcerpt = isEmpty(data.excerpt);
  if (needExcerpt && !meta.description) throw new Error('no description found on the page');

  const needCover = isEmpty(data.coverImage?.src);
  let image;
  if (needCover) {
    const errors = [];
    for (const candidate of meta.images.slice(0, 5)) {
      try {
        image = await fetchImage(candidate);
        break;
      } catch (err) {
        errors.push(err.message);
      }
    }
    if (!image) {
      throw new Error(
        meta.images.length
          ? `no usable image (${errors.join('; ')})`
          : 'no image found on the page',
      );
    }
  }

  return { meta, image, needExcerpt, needCover, artists };
}

// -------------------------------------------------------------- driver

const report = { changed: [], failures: [], warnings: [] };

function annotate(level, file, message) {
  console[level === 'error' ? 'error' : 'warn'](`  ${level}: ${message}`);
  if (IN_ACTIONS) {
    const safe = message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    console.log(`::${level} file=${rel(file)}::${safe}`);
  }
}

/** Returns the frontmatter with its `excerpt` entry replaced and all else as it was. */
function replaceExcerpt(yaml, doc, excerpt) {
  // Folded block scalar, as Keystatic writes long text.
  const entry = stringify({ excerpt }, { defaultStringType: 'BLOCK_FOLDED', defaultKeyType: 'PLAIN' });
  const pair = doc.contents?.items.find((p) => String(p.key) === 'excerpt');
  if (!pair) return `${yaml}\n${entry.trimEnd()}`;
  const start = pair.key.range[0];
  const end = pair.value?.range[2] ?? pair.key.range[2];
  const newline = yaml.slice(start, end).endsWith('\n') ? '\n' : '';
  return yaml.slice(0, start) + entry.trimEnd() + newline + yaml.slice(end);
}

async function processFile(file, artists, { dryRun, refreshExcerpt }) {
  const slug = path.basename(file, '.mdoc');
  const text = await readFile(file, 'utf8');
  const fm = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/.exec(text);
  console.log(rel(file));
  if (!fm) {
    report.failures.push({ file, message: 'no frontmatter found' });
    annotate('error', file, 'no frontmatter found');
    return;
  }
  const doc = parseDocument(fm[1]);
  if (doc.errors.length) {
    const message = `frontmatter is not valid YAML: ${doc.errors[0].message}`;
    report.failures.push({ file, message });
    annotate('error', file, message);
    return;
  }
  const data = doc.toJS() ?? {};
  const fmStart = text.indexOf(fm[1], fm.index);
  const withFrontmatter = (yaml) => text.slice(0, fmStart) + yaml + text.slice(fmStart + fm[1].length);

  if (refreshExcerpt) {
    if (isEmpty(data.externalUrl)) throw new Error('no external link to read the excerpt from');
    const { description } = await fetchMetadata(data);
    if (!description) throw new Error('no description found on the page');
    const excerpt = truncateExcerpt(description);
    if (excerpt === data.excerpt) {
      console.log('  ok, excerpt already up to date');
      return;
    }
    console.log(`  ${dryRun ? 'would set' : 'set'} excerpt (${excerpt.length} characters): ${excerpt}`);
    if (!dryRun) await writeFile(file, withFrontmatter(replaceExcerpt(fm[1], doc, excerpt)));
    report.changed.push(file);
    return;
  }

  const isCandidate = !isEmpty(data.externalUrl) && data.autofill === true;

  if (!isCandidate) {
    const missing = missingFields(data);
    if (missing.length) {
      const message = `hidden from the site, missing ${missing.join(', ')}`;
      report.warnings.push({ file, message });
      annotate('warning', file, message);
    } else {
      console.log('  ok, nothing to do');
    }
    return;
  }

  const changes = [];
  try {
    const result = await unfurl(data, artists);
    const { meta, image } = result;
    const set = (key, value) => {
      doc.set(key, value);
      changes.push(`${key}: ${value}`);
    };

    set('title', meta.title);
    if (meta.date) set('date', meta.date);
    if (result.needExcerpt) set('excerpt', truncateExcerpt(meta.description));

    if (result.needCover) {
      const src = `../../assets/images/news/${slug}/coverImage/src.jpg`;
      if (!dryRun) {
        const target = path.join(IMAGES_DIR, slug, 'coverImage', 'src.jpg');
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, image.data);
      }
      setCover(doc, 'src', src);
      changes.push(`coverImage.src: ${src} (${image.width}x${image.height})`);
    }
    if (isEmpty(data.coverImage?.alt)) {
      setCover(doc, 'alt', meta.title);
      changes.push(`coverImage.alt: ${meta.title}`);
    }
    if (isEmpty(data.coverImage?.credit)) {
      const credit = `Image: ${meta.siteName}`;
      setCover(doc, 'credit', credit);
      changes.push(`coverImage.credit: ${credit}`);
    }

    const existing = Array.isArray(data.relatedArtists) ? data.relatedArtists : [];
    const added = mentionedArtists(artists, `${meta.title}\n${meta.description}`).filter(
      (s) => !existing.includes(s),
    );
    if (added.length) {
      if (Array.isArray(data.relatedArtists)) {
        added.forEach((s) => doc.addIn(['relatedArtists'], s));
      } else {
        doc.set('relatedArtists', added);
      }
      changes.push(`relatedArtists: +${added.join(', ')}`);
    }
  } catch (err) {
    const message = err.name === 'TimeoutError' ? 'the link timed out' : err.message;
    report.failures.push({ file, message });
    annotate('error', file, message);
    changes.length = 0;
  }

  doc.set('autofill', false);
  changes.push('autofill: false');

  const out = withFrontmatter(doc.toString({ lineWidth: 0 }).replace(/\n+$/, ''));

  for (const c of changes) console.log(`  ${dryRun ? 'would set' : 'set'} ${c}`);
  if (out !== text) {
    if (!dryRun) await writeFile(file, out);
    report.changed.push(file);
  }
}

function writeSummary() {
  const target = process.env.GITHUB_STEP_SUMMARY;
  if (!IN_ACTIONS || !target) return;
  const lines = ['## Fill in news posts from links', ''];
  const list = (title, items, fmt) => {
    if (!items.length) return;
    lines.push(`**${title}**`, '', ...items.map(fmt), '');
  };
  list('Updated', report.changed, (f) => `- \`${rel(f)}\``);
  list('Failed', report.failures, (f) => `- \`${rel(f.file)}\`: ${f.message}`);
  list('Hidden from the site', report.warnings, (w) => `- \`${rel(w.file)}\`: ${w.message}`);
  if (lines.length === 2) lines.push('Nothing to do.');
  appendFileSync(target, `${lines.join('\n')}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const refreshExcerpt = args.includes('--refresh-excerpt');
  const paths = args.filter((a) => !a.startsWith('--'));
  // Overwriting text is opt-in per post, never every post at once.
  if (refreshExcerpt && !paths.length) {
    console.error('--refresh-excerpt needs the paths of the posts to refresh');
    process.exitCode = 1;
    return;
  }

  const files = paths.length
    ? paths.map((p) => path.resolve(p))
    : (await readdir(NEWS_DIR))
        .filter((f) => f.endsWith('.mdoc'))
        .sort()
        .map((f) => path.join(NEWS_DIR, f));

  const artists = await loadArtists();
  for (const file of files) {
    try {
      await processFile(file, artists, { dryRun, refreshExcerpt });
    } catch (err) {
      report.failures.push({ file, message: err.message });
      annotate('error', file, err.message);
    }
  }

  writeSummary();
  console.log(
    `\n${dryRun ? '[dry run] ' : ''}${report.changed.length} updated, ${report.failures.length} failed, ${report.warnings.length} hidden`,
  );
  process.exitCode = report.failures.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
