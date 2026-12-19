import type { CollectionEntry } from 'astro:content';
import type { PublishedPost } from './news';

type Post = PublishedPost;
type Artist = CollectionEntry<'artists'>;

export type CarouselSlide =
  | { kind: 'news'; post: Post }
  | { kind: 'artist'; artist: Artist };

/** The most recent news posts the carousel will show. */
export const NEWS_CAP = 10;

/** One artist after every two news posts, so a full run of news gains half as many artists. */
export const MAX_SLIDES = NEWS_CAP + NEWS_CAP / 2;

interface Composition {
  slides: CarouselSlide[];
  /** Featured artists with no slot. The script rotates them in, so their cards must exist. */
  pool: Artist[];
}

/**
 * Lays out the carousel: news, news, artist, repeating. Any slots the news
 * does not claim are filled with the remaining featured artists, appended
 * after the last news post, until the carousel reaches MAX_SLIDES.
 *
 * `posts` must already be filtered and sorted newest first; `featured` is the
 * A-Z featured roster. Artists are placed in A-Z order here so the page makes
 * sense without JS; the script reshuffles which artist sits in each slot.
 * `fallback` keeps the page opening on a photograph when there is no content
 * to feature.
 */
export function composeSlides(
  posts: Post[],
  featured: Artist[],
  fallback?: Artist,
): Composition {
  const news = posts.slice(0, NEWS_CAP);
  const patternSlots = Math.floor(news.length / 2);
  const artistSlots =
    featured.length === 0
      ? 0
      : Math.max(patternSlots, Math.min(featured.length, MAX_SLIDES - news.length));

  let placed = 0;
  const nextArtist = (): CarouselSlide => {
    const artist = featured[placed % featured.length];
    placed += 1;
    return { kind: 'artist', artist };
  };

  const slides: CarouselSlide[] = [];
  news.forEach((post, i) => {
    slides.push({ kind: 'news', post });
    if (i % 2 === 1) slides.push(nextArtist());
  });
  while (placed < artistSlots) slides.push(nextArtist());

  if (slides.length === 0 && fallback) {
    slides.push({ kind: 'artist', artist: fallback });
  }

  return { slides, pool: featured.slice(artistSlots) };
}
