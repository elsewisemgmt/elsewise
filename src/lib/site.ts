import { getEntry } from 'astro:content';

/** The fixed text and contact details managed under "Site" in Keystatic. */
export async function getSiteSettings() {
  const entry = await getEntry('siteSettings', 'site');
  if (!entry) throw new Error('Missing src/content/pages/site.yaml');
  return entry.data;
}

/** Meta descriptions for the top-level pages. */
export async function getSeo() {
  const entry = await getEntry('pageSeo', 'seo');
  if (!entry) throw new Error('Missing src/content/pages/seo.yaml');
  return entry.data;
}
