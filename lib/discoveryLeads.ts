import { createHash } from "node:crypto"

export const LEAD_PREFIX = "discovery:lead:"
/** A discovery chat email is kept 24 months after the visitor's last report, then Redis drops it. */
export const LEAD_TTL_SECONDS = 730 * 24 * 60 * 60

/** The hash keeps the address out of the key name; the value holds the lead record. */
export const leadKey = (email: string): string =>
  `${LEAD_PREFIX}${createHash("sha256").update(email).digest("hex")}`
