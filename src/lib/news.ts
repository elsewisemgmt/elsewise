import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';

type NewsEntry = CollectionEntry<'news'>;

/** A news entry with everything the site needs to render it. */
export type PublishedPost = NewsEntry & {
  data: NewsEntry['data'] & {
    excerpt: string;
    coverImage: { src: ImageMetadata; alt: string; credit?: string };
  };
};

export function isComplete(post: NewsEntry): post is PublishedPost {
  const { title, excerpt, coverImage } = post.data;
  return Boolean(title && excerpt && coverImage?.src && coverImage.alt);
}

/**
 * Drafts show in dev only. Incomplete posts are hidden everywhere: an entry
 * still waiting for the link autofill must never render half-empty.
 */
export async function getPublishedNews(): Promise<PublishedPost[]> {
  return (await getCollection('news'))
    .filter((post) => import.meta.env.DEV || !post.data.draft)
    .filter(isComplete)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}
