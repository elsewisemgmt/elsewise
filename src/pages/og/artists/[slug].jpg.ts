import { getCollection } from 'astro:content';
import type { APIRoute, GetStaticPaths } from 'astro';

export const prerender = true;

export const getStaticPaths = (async () => {
  const artists = await getCollection('artists');
  return artists.map((artist) => ({
    params: { slug: artist.id },
    props: { source: artist.data.heroImage.src },
  }));
}) satisfies GetStaticPaths;

// Link previews are 1.91:1. Cropping would cut faces off portrait photos, so the
// whole photo is fitted inside the frame on the site's dark background instead.
export const GET: APIRoute = async ({ props }) => {
  // Imported here so sharp stays out of the Worker bundle; this route only runs
  // at build time, in Node.
  const { default: sharp } = await import('sharp');
  const source = props.source as ImageMetadata & { fsPath?: string };
  if (!source.fsPath) {
    throw new Error(`No file path for hero image ${source.src}`);
  }

  const jpeg = await sharp(source.fsPath)
    .rotate()
    .resize(1200, 630, { fit: 'contain', background: '#100f0d' })
    .flatten({ background: '#100f0d' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg' } });
};
