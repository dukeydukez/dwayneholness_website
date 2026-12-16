import { createHash } from "node:crypto"

const RETRY_PREFIX = "newsletter:retry:"
/** Beehiiv-failure backup lives 30 days, then Redis drops it. */
export const RETRY_TTL_SECONDS = 2_592_000

/** The hash keeps the address out of the key name; the value holds the address for the retry. */
export const retryKey = (email: string): string =>
  `${RETRY_PREFIX}${createHash("sha256").update(email).digest("hex")}`
