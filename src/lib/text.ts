const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Turns editor-written `*italic*` pairs into <em>, for use with set:html.
 *
 * The string is HTML-escaped first and only then are the pairs converted, so
 * the only markup that can ever appear in the output is the <em> added here.
 * An asterisk that has no closing partner is left as a literal asterisk.
 */
export function inlineEmphasis(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
  return escaped.replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<em>$1</em>');
}
