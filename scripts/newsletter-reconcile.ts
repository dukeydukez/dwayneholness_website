/**
 * Newsletter reconcile: checks the Redis copies of newsletter emails against Beehiiv.
 *
 * Background (Dec 16, 2026): /api/newsletter used to add every sign-up to the permanent Redis set
 * "newsletter:subscribers". It no longer does. Beehiiv is the only list; Redis only keeps a
 * 30-day "newsletter:retry:<sha256>" copy when a Beehiiv call fails.
 *
 * Usage (from the repo root, with the production env pulled into .env.local):
 *
 *   node --env-file=.env.local scripts/newsletter-reconcile.ts
 *       Dry run. Prints how many addresses sit in the old set and in retry keys. Emails are masked.
 *
 *   node --env-file=.env.local scripts/newsletter-reconcile.ts --push
 *       Sends every address from the old set and the retry keys to Beehiiv (no welcome email,
 *       does not reactivate anyone who unsubscribed). A retry key is deleted once Beehiiv accepts it.
 *
 * This script never deletes or edits the old "newsletter:subscribers" set. Once Dwayne confirms
 * every address is in Beehiiv, delete it by hand: DEL newsletter:subscribers
 *
 * Needs Node 22.18+ (runs TypeScript directly). Env: UPSTASH_REDIS_REST_URL,
 * UPSTASH_REDIS_REST_TOKEN, and for --push BEEHIIV_API_KEY and BEEHIIV_PUBLICATION_ID.
 */
import { Redis } from "@upstash/redis"

const LEGACY_SET = "newsletter:subscribers"
const RETRY_MATCH = "newsletter:retry:*"

const mask = (email: string): string => `***@${email.split("@")[1] ?? ""}`

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

async function retryKeys(redis: Redis): Promise<string[]> {
  const keys: string[] = []
  let cursor: string | number = 0
  do {
    const [next, batch]: [string | number, string[]] = await redis.scan(cursor, { match: RETRY_MATCH, count: 100 })
    keys.push(...batch)
    cursor = next
  } while (String(cursor) !== "0")
  return keys
}

async function pushToBeehiiv(email: string): Promise<number> {
  const apiKey = requireEnv("BEEHIIV_API_KEY")
  const publicationId = requireEnv("BEEHIIV_PUBLICATION_ID")
  const res = await fetch(`https://api.beehiiv.com/v2/publications/${publicationId}/subscriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      reactivate_existing: false,
      send_welcome_email: false,
      utm_source: "dwayneholness.com-reconcile",
    }),
  })
  return res.status
}

async function main(): Promise<void> {
  const push = process.argv.includes("--push")
  const redis = new Redis({ url: requireEnv("UPSTASH_REDIS_REST_URL"), token: requireEnv("UPSTASH_REDIS_REST_TOKEN") })

  const legacy = await redis.smembers(LEGACY_SET)
  const keys = await retryKeys(redis)
  process.stdout.write(`Old set "${LEGACY_SET}": ${legacy.length} addresses\n`)
  process.stdout.write(`Retry keys "${RETRY_MATCH}": ${keys.length}\n`)
  if (!push) {
    process.stdout.write("Dry run. Add --push to send these to Beehiiv.\n")
    return
  }

  for (const email of legacy) {
    process.stdout.write(`old set  ${mask(email)}  beehiiv ${await pushToBeehiiv(email)}\n`)
  }
  for (const key of keys) {
    const email = await redis.get<string>(key)
    if (!email) continue
    const status = await pushToBeehiiv(email)
    if (status >= 200 && status < 300) await redis.del(key)
    process.stdout.write(`retry    ${mask(email)}  beehiiv ${status}${status < 300 ? "  (retry key removed)" : ""}\n`)
  }
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`)
  process.exit(1)
})
