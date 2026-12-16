/**
 * Remove personal data from free text (error messages, stacks) before it is
 * logged or stored: URL query strings, tokens, emails, coordinates, plates.
 */
export function scrubText(text: string | undefined, maxLength = 500): string {
  if (!text) {
    return "";
  }
  return text
    .replace(/https?:\/\/[^\s)'"]+/gi, (url) => {
      try {
        const parsed = new URL(url);
        return `${parsed.origin}${parsed.pathname}`;
      } catch {
        return "[url]";
      }
    })
    .replace(/\beyJ[\w-]+(?:\.[\w-]+)*/g, "[token]")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/-?\b\d{1,3}\.\d{3,}/g, "[number]")
    .replace(/\b(?:\d{7,8}|\d{2}-\d{3}-\d{2}|\d{3}-\d{2}-\d{3})\b/g, "[number]")
    .slice(0, maxLength);
}
