/**
 * Discovery leads migrate: puts discovery chat emails saved before Dec 16, 2026 on the 24-month clock.
 *
 * Background: /api/discovery/results used to add every email to the permanent Redis set
 * "discovery:leads" (members are JSON: { email, timestamp }). It now writes one key per email,
 * "discovery:lead:<sha256>", that expires 24 months after the visitor's latest report.
 *
 * Usage (from the repo root, with the production env pulled into .env.local):
 *
 *   node --env-file=.env.local scripts/discovery-leads-migrate.ts
 *       Dry run. Prints how many old entries would move and how many are already past 24 months.
 *       Emails are masked.
 *
 *   node --env-file=.env.local scripts/discovery-leads-migrate.ts --apply
 *       Writes each entry younger than 24 months to its own key with the time it has left. Entries
 *       already past 24 months are skipped. Old entries never get newsletter consent recorded
 *       (newsletter: false), because none was asked for. A newer key for the same email is kept.
 *
 * This script never deletes the old "discovery:leads" set. After --apply, check the keys, then
 * delete it by hand: DEL discovery:leads
 *
 * Needs Node 22.18+ (runs TypeScript directly). Env: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN.
 * Keep LEAD_PREFIX and the TTL in step with lib/discoveryLeads.ts.
 */
import { createHash } from "node:crypto"
import { Redis } from "@upstash/redis"

const LEGACY_SET = "discovery:leads"
const LEAD_PREFIX = "discovery:lead:"
const LEAD_TTL_SECONDS = 730 * 24 * 60 * 60

type Lead = { email: string; timestamp: number }

const mask = (email: string): string => `***@${email.split("@")[1] ?? ""}`
const leadKey = (email: string): string => `${LEAD_PREFIX}${createHash("sha256").update(email).digest("hex")}`

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

/** The Upstash client may already have parsed each JSON member. */
function parse(member: unknown): Lead | null {
  try {
    const raw = typeof member === "string" ? JSON.parse(member) : member
    if (raw && typeof raw.email === "string" && typeof raw.timestamp === "number") {
      return { email: raw.email, timestamp: raw.timestamp }
    }
  } catch {
    // fall through
  }
  return null
}

/** Seconds left before the lead reaches 24 months, or 0 if it already has. */
const secondsLeft = (timestamp: number, now: number): number =>
  Math.max(0, Math.floor(LEAD_TTL_SECONDS - (now - timestamp) / 1000))

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply")
  const redis = new Redis({ url: requireEnv("UPSTASH_REDIS_REST_URL"), token: requireEnv("UPSTASH_REDIS_REST_TOKEN") })
  const now = Date.now()

  const members = await redis.smembers(LEGACY_SET)
  const leads = members.map(parse)
  const unreadable = leads.filter((l) => l === null).length
  // Keep the newest entry per email.
  const latest = [...leads.filter((l): l is Lead => l !== null)]
    .sort((a, b) => a.timestamp - b.timestamp)
    .reduce((acc, l) => new Map(acc).set(l.email, l), new Map<string, Lead>())
  const live = [...latest.values()].filter((l) => secondsLeft(l.timestamp, now) > 0)

  process.stdout.write(`Old set "${LEGACY_SET}": ${members.length} entries, ${latest.size} emails\n`)
  process.stdout.write(`Younger than 24 months (would move): ${live.length}\n`)
  process.stdout.write(`Past 24 months (skipped): ${latest.size - live.length}\n`)
  if (unreadable > 0) process.stdout.write(`Unreadable entries (left alone): ${unreadable}\n`)
  if (!apply) {
    process.stdout.write("Dry run. Add --apply to write the expiring keys.\n")
    return
  }

  for (const lead of live) {
    const key = leadKey(lead.email)
    const ex = secondsLeft(lead.timestamp, now)
    // nx: never overwrite a newer record written by the live site.
    const wrote = await redis.set(key, JSON.stringify({ ...lead, newsletter: false }), { ex, nx: true })
    const days = Math.round(ex / 86_400)
    process.stdout.write(`${mask(lead.email)}  ${wrote ? `moved, expires in ${days} days` : "kept newer key"}\n`)
  }
  process.stdout.write(`Done. The old set is untouched; delete it by hand once you've checked: DEL ${LEGACY_SET}\n`)
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`)
  process.exit(1)
})
