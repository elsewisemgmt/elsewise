import { defineMiddleware } from 'astro:middleware';

/** The Keystatic admin UI and its API are on-demand routes that must never be indexed. */
const KEYSTATIC_PATH = /^\/(api\/)?keystatic(\/|$)/;

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (KEYSTATIC_PATH.test(context.url.pathname)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
});
