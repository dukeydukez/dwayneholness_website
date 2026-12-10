import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { log } from "@/lib/enquiry/log"

/** Enquiry form: at most 5 submissions per IP in any 10-minute sliding window. */
export const ENQUIRY_LIMIT = { requests: 5, window: "10 m" } as const

type Limiter = { limit: (id: string) => Promise<{ success: boolean }> }

let limiter: Limiter | null | undefined
let warned = false

function build(): Limiter | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(ENQUIRY_LIMIT.requests, ENQUIRY_LIMIT.window),
    prefix: "dwayne:enquiry",
  })
}

/** First address in x-forwarded-for (set by Vercel), then x-real-ip, else a shared bucket. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown"
}

/**
 * True when the request may proceed. With no Upstash credentials, limiting is skipped and that
 * is logged once per process. A Redis failure lets the request through rather than blocking enquiries.
 */
export async function allowEnquiry(request: Request): Promise<boolean> {
  if (limiter === undefined) limiter = build()
  if (!limiter) {
    if (!warned) {
      warned = true
      log.info("enquiry: rate limit off, Upstash env not set")
    }
    return true
  }
  try {
    const { success } = await limiter.limit(clientIp(request))
    return success
  } catch (err) {
    log.error("enquiry: rate limit check failed", { name: err instanceof Error ? err.name : "unknown" })
    return true
  }
}

/** Test seam: forget the cached limiter and the one-time log. */
export function resetRateLimitForTests(): void {
  limiter = undefined
  warned = false
}
