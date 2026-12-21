const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export const formatDate = (date: Date) => dateFormat.format(date);

/** Host of an external URL without "www.", or "Elsewise" for our own posts. */
export function sourceHost(externalUrl?: string): string {
  if (!externalUrl) return 'Elsewise';
  return new URL(externalUrl).hostname.replace(/^www\./, '');
}
