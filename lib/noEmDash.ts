/**
 * Site copy never uses em dashes (Canadian house style). Claude sometimes writes them anyway,
 * so every discovery reply passes through here before it reaches the visitor.
 * Works line by line, so paragraph breaks survive, and only touches text next to a dash:
 *   "1. Title — insight"  -> "1. Title: insight"   (numbered list items)
 *   "a — b" / "a—b"       -> "a, b"
 *   "2020—2024"           -> "2020 to 2024"
 *   "wait —" / "— note"   -> "wait" / "note"       (dash at a line edge is dropped)
 *   "Why? — yes"          -> "Why? yes"            (no comma after punctuation)
 */
const EM_DASH = "—"
const PUNCTUATION = /[,.!?;:]/
const LIST_TITLE = /^(\s*\d+\.\s+[^—\n]{1,60}?)[ \t]*—[ \t]*/

function replaceDash(line: string): string {
  return line.replace(/[ \t]*—[ \t]*/g, (match, offset: number) => {
    const before = line.slice(0, offset).trimEnd()
    const after = line.slice(offset + match.length)
    const prev = before.slice(-1)
    const next = after.charAt(0)
    if (!before || !after.trim()) return ""
    if (/\d/.test(prev) && /\d/.test(next)) return " to "
    if (PUNCTUATION.test(prev)) return " "
    if (PUNCTUATION.test(next)) return ""
    return ", "
  })
}

function fixLine(line: string): string {
  if (!line.includes(EM_DASH)) return line
  const listed = line.replace(LIST_TITLE, (_m, title: string) =>
    PUNCTUATION.test(title.slice(-1)) ? `${title} ` : `${title}: `,
  )
  return replaceDash(listed).trimEnd()
}

export function noEmDash(text: string): string {
  if (!text.includes(EM_DASH)) return text
  return text.split("\n").map(fixLine).join("\n")
}
