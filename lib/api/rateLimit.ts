import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { log } from "@/lib/log"
import { checkRateLimit } from "@/lib/rate-limit"

export interface LimiterOptions {
  /** Redis key prefix and in-memory bucket name, e.g. "dwayne:newsletter". */
  prefix: string
  requests: number
  windowSeconds: number
}

export interface Limiter {
  /** True when the request may proceed. */
  allow: (request: Request) => Promise<boolean>
}

/** First address in x-forwarded-for (set by Vercel), then x-real-ip, else a shared bucket. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown"
}

function buildUpstash({ prefix, requests, windowSeconds }: LimiterOptions): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  return new Ratelimit({
    redis: new Redis({ url, token }),
    limiter: Ratelimit.slidingWindow(requests, `${windowSeconds} s`),
    prefix,
  })
}

/**
 * Per-IP limiter backed by Upstash. It fails closed: if Upstash is not configured or a Redis call
 * fails, the in-memory limiter in lib/rate-limit.ts applies the same limit instead of letting
 * every request through.
 */
export function createLimiter(options: LimiterOptions): Limiter {
  let upstash: Ratelimit | null | undefined
  const memory = (ip: string): boolean =>
    checkRateLimit(`${options.prefix}:fallback:${ip}`, {
      limit: options.requests,
      windowMs: options.windowSeconds * 1000,
    }).allowed

  return {
    async allow(request) {
      const ip = clientIp(request)
      if (upstash === undefined) upstash = buildUpstash(options)
      if (!upstash) return memory(ip)
      try {
        const { success } = await upstash.limit(ip)
        return success
      } catch (err) {
        log.error("rate limit: upstash failed, using in-memory limit", {
          prefix: options.prefix,
          name: err instanceof Error ? err.name : "unknown",
        })
        return memory(ip)
      }
    },
  }
}
