/**
 * Flags messages that look like sales pitches rather than real requests.
 * Built from the spam that got past the Corex form in Nov 2026. A flagged message is still
 * delivered, only tagged, so an odd-looking real lead is never lost.
 */
export type SpamInput = {
  /** Short identity fields where a URL or a pitch never belongs. */
  identity: readonly string[]
  /** Free-text fields. */
  texts: readonly string[]
}

const UNSUBSCRIBE = /\b(reply\s+["']?stop|unsubscribe|opt[\s-]?out)\b/i
const PITCH =
  /\b(seo|backlinks?|white[\s-]?label|guest\s+posts?|link\s+building|lead\s+generation|digital\s+marketing\s+(agency|company|services)|rank(ing)?s?\s+(on|in)\s+google|first\s+page\s+of\s+google|outsourc\w*|virtual\s+assistants?|web\s*(site)?\s+(design|development)\s+services|crypto|casino|loan\s+offer)\b/i
const URLISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|uk|biz|info)\b)/i
const LINK = /https?:\/\/|www\./gi

export function spamSignals({ identity, texts }: SpamInput): string[] {
  const all = [...identity, ...texts].filter(Boolean)
  const joined = all.join("\n")
  const longOnes = all.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 30)

  const checks: [boolean, string][] = [
    [UNSUBSCRIBE.test(joined), "unsubscribe wording"],
    [PITCH.test(joined), "sales pitch wording"],
    [identity.some((v) => URLISH.test(v)), "web address in name or organization"],
    [new Set(longOnes).size < longOnes.length, "same text pasted in two fields"],
    [(joined.match(LINK) ?? []).length > 2, "several links"],
  ]
  return checks.filter(([hit]) => hit).map(([, reason]) => reason)
}

export const SPAM_PREFIX = "[Likely spam] "
