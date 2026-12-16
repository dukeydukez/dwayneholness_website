import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { log } from "@/lib/enquiry/log"

/** Enquiry form: at most 5 submissions per IP in any 10-minute sliding window. */
export const ENQUIRY_LIMIT = { requests: 5, window: "10 m" } as const

/** Upstash's own default is 5 s, after which it answers "success"; give up sooner and fall back. */
const UPSTASH_TIMEOUT_MS = 1500
const WINDOW_MS = 10 * 60 * 1000
/** Upper bound on fallback entries so a flood of spoofed IPs can't grow memory without limit. */
export const MAX_FALLBACK_KEYS = 10_000

/** Keys the spam guards need. Production refuses enquiries without them rather than run unguarded. */
const GUARD_KEYS = ["TURNSTILE_SECRET_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"] as const

type Limiter = { limit: (id: string) => Promise<{ success: boolean; reason?: string }> }

let limiter: Limiter | null | undefined
let warned = false
let envWarned = false
let fallback: ReadonlyMap<string, readonly number[]> = new Map()

/** Names of guard keys missing in production; always empty in preview and local. */
export function enquiryGuardsMissing(): readonly string[] {
  if (process.env.VERCEL === "1" && !process.env.VERCEL_ENV && !envWarned) {
    envWarned = true
    log.error("enquiry: VERCEL_ENV not set on Vercel, production spam checks are off")
  }
  if (process.env.VERCEL_ENV !== "production") return []
  return GUARD_KEYS.filter((key) => !process.env[key])
}

/**
 * Per-instance sliding window used when Upstash is missing or failing. Weaker than the shared
 * limiter (each serverless instance counts on its own) but never unlimited.
 */
function allowFallback(ip: string, now = Date.now()): boolean {
  const live = (t: number) => now - t < WINDOW_MS
  const recent = (fallback.get(ip) ?? []).filter(live)
  if (recent.length >= ENQUIRY_LIMIT.requests) return false
  fallback = withRoom(fallback, ip, now)
  return true

  /**
   * Re-inserts ip last (Map order tracks recency). When full: drop expired keys, then the oldest
   * IP that isn't at its limit, and only then the oldest blocked IP, so cycling addresses can't
   * free a blocked one.
   */
  function withRoom(map: ReadonlyMap<string, readonly number[]>, key: string, at: number) {
    let entries = [...map].filter(([k]) => k !== key)
    if (entries.length >= MAX_FALLBACK_KEYS) entries = entries.filter(([, ts]) => ts.some(live))
    if (entries.length >= MAX_FALLBACK_KEYS) {
      const blocked = ([, ts]: readonly [string, readonly number[]]) =>
        ts.filter(live).length >= ENQUIRY_LIMIT.requests
      const victim = entries.findIndex((e) => !blocked(e))
      const drop = victim === -1 ? 0 : victim
      entries = [...entries.slice(0, drop), ...entries.slice(drop + 1)]
    }
    return new Map<string, readonly number[]>([...entries, [key, [...recent, at]]])
  }
}

function build(): Limiter | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(ENQUIRY_LIMIT.requests, ENQUIRY_LIMIT.window),
    prefix: "dwayne:enquiry",
    timeout: UPSTASH_TIMEOUT_MS,
  })
}

/** First address in x-forwarded-for (set by Vercel), then x-real-ip, else a shared bucket. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown"
}

/**
 * True when the request may proceed. With no Upstash credentials (logged once per process) or a
 * Redis failure or timeout, the per-instance fallback applies, so the form is never unlimited.
 */
export async function allowEnquiry(request: Request): Promise<boolean> {
  if (limiter === undefined) limiter = build()
  if (!limiter) {
    if (!warned) {
      warned = true
      log.info("enquiry: Upstash env not set, using per-instance rate limit")
    }
    return allowFallback(clientIp(request))
  }
  try {
    const { success, reason } = await limiter.limit(clientIp(request))
    // The library answers success when it times out; that is an outage, not a pass.
    if (reason === "timeout") throw new Error("Upstash rate limit timed out")
    return success
  } catch (err) {
    log.error("enquiry: rate limit check failed, using per-instance limit", {
      name: err instanceof Error ? err.name : "unknown",
    })
    return allowFallback(clientIp(request))
  }
}

/** Test seam: forget the cached limiter, the one-time log and the fallback counts. */
export function resetRateLimitForTests(): void {
  limiter = undefined
  warned = false
  envWarned = false
  fallback = new Map()
}
