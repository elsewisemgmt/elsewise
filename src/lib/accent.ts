export interface AccentSegment {
  text: string;
  accent: boolean;
}

/**
 * Splits editor text into plain and serif-accent segments: `*word*` marks an
 * accent. An asterisk without a closing partner stays a literal asterisk.
 * Callers render the segments through Astro expressions, never set:html.
 */
export function splitAccent(text: string): AccentSegment[] {
  const segments: AccentSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(/\*([^*\s](?:[^*]*[^*\s])?)\*/g)) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index), accent: false });
    segments.push({ text: match[1], accent: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last), accent: false });
  return segments;
}
