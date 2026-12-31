/**
 * Article titles mark their key word or phrase with *asterisks*, which the
 * article and listing pages render as the gold italic accent.
 * True when the title holds at least one closed, non-empty marker.
 */
export function hasTitleAccent(title: string): boolean {
  return /\*[^*\n]+\*/.test(title)
}
