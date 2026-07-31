const DANGEROUS_TAGS =
  /<\/?(?:script|style|iframe|object|embed|link|meta|form|svg|math)(?:\s[^>]*)?>/gi;
const EVENT_ATTRS = /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi;
const JS_URLS =
  /\s+(?:href|src|xlink:href)\s*=\s*(['"])\s*javascript:[\s\S]*?\1/gi;

/** Lightweight HTML sanitizer for TipTap issue/comment bodies. */
export function sanitizeRichText(html: string): string {
  return html
    .replace(DANGEROUS_TAGS, "")
    .replace(EVENT_ATTRS, "")
    .replace(JS_URLS, "")
    .trim();
}

export function isBlankRichText(html: string): boolean {
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0;
}
