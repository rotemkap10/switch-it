/**
 * Wrap a left-to-right value (a plate such as 12-345-**) so its punctuation
 * keeps its place when it appears inside Hebrew text.
 */
export function isolateLtr(value: string): string {
  return `⁦${value}⁩`;
}
