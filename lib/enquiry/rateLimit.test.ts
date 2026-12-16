import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { limit, slidingWindow, ctor } = vi.hoisted(() => ({
  limit: vi.fn(),
  slidingWindow: vi.fn(() => "sliding"),
  ctor: vi.fn(),
}))
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: Object.assign(
    class {
      limit = limit
      constructor(config: unknown) {
        ctor(config)
      }
    },
    { slidingWindow },
  ),
}))
vi.mock("@upstash/redis", () => ({ Redis: class {} }))
vi.mock("@/lib/enquiry/log", () => ({ log: { error: vi.fn(), info: vi.fn() } }))

import { MAX_FALLBACK_KEYS, allowEnquiry, clientIp, enquiryGuardsMissing, resetRateLimitForTests } from "./rateLimit"
import { log } from "@/lib/enquiry/log"

const req = (headers: Record<string, string> = {}) => new Request("http://localhost/api/enquiry", { headers })

beforeEach(() => {
  resetRateLimitForTests()
  limit.mockReset()
  ctor.mockReset()
  vi.mocked(log.info).mockReset()
  vi.mocked(log.error).mockReset()
})
afterEach(() => vi.unstubAllEnvs())

describe("clientIp", () => {
  it("takes the first forwarded address, then x-real-ip, then a shared bucket", () => {
    expect(clientIp(req({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5")
    expect(clientIp(req({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7")
    expect(clientIp(req())).toBe("unknown")
  })
})

describe("allowEnquiry", () => {
  const configure = () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
  }

  it("uses a per-instance limit of 5 per 10 minutes when Upstash is not configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    for (let i = 0; i < 5; i++) expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(true)
    expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(false)
    expect(await allowEnquiry(req({ "x-forwarded-for": "198.51.100.9" }))).toBe(true)
    expect(log.info).toHaveBeenCalledTimes(1)
    expect(limit).not.toHaveBeenCalled()
  })

  it("uses a 5 per 10 minute sliding window keyed by IP with a short timeout when configured", async () => {
    configure()
    limit.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false })
    expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(true)
    expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(false)
    expect(slidingWindow).toHaveBeenCalledWith(5, "10 m")
    expect(ctor).toHaveBeenCalledTimes(1)
    expect(ctor.mock.calls[0][0]).toMatchObject({ prefix: "dwayne:enquiry", timeout: 1500 })
    expect(limit).toHaveBeenCalledWith("203.0.113.5")
  })

  it("falls back to the per-instance limit, never unlimited, when Redis fails", async () => {
    configure()
    limit.mockRejectedValue(new Error("down"))
    for (let i = 0; i < 5; i++) expect(await allowEnquiry(req())).toBe(true)
    expect(await allowEnquiry(req())).toBe(false)
    expect(log.error).toHaveBeenCalled()
  })

  it("treats an Upstash timeout as an outage, not a pass", async () => {
    configure()
    limit.mockResolvedValue({ success: true, reason: "timeout" })
    for (let i = 0; i < 5; i++) expect(await allowEnquiry(req())).toBe(true)
    expect(await allowEnquiry(req())).toBe(false)
    expect(log.error).toHaveBeenCalled()
  })

  it("never frees a blocked IP when the fallback table fills with other addresses", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    const blocked = req({ "x-forwarded-for": "203.0.113.5" })
    for (let i = 0; i < 5; i++) await allowEnquiry(blocked)
    for (let i = 0; i < MAX_FALLBACK_KEYS + 5; i++) await allowEnquiry(req({ "x-forwarded-for": `10.0.${i >> 8}.${i & 255}` }))
    expect(await allowEnquiry(blocked)).toBe(false)
  }, 60_000)
})

describe("enquiryGuardsMissing", () => {
  it("lists nothing outside production", () => {
    vi.stubEnv("VERCEL_ENV", "preview")
    vi.stubEnv("TURNSTILE_SECRET_KEY", "")
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    expect(enquiryGuardsMissing()).toEqual([])
  })
  it("names each missing guard key in production", () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("TURNSTILE_SECRET_KEY", "")
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    expect(enquiryGuardsMissing()).toEqual(["TURNSTILE_SECRET_KEY", "UPSTASH_REDIS_REST_TOKEN"])
  })
  it("warns once when running on Vercel without VERCEL_ENV, since the production checks would be off", () => {
    vi.stubEnv("VERCEL", "1")
    vi.stubEnv("VERCEL_ENV", "")
    expect(enquiryGuardsMissing()).toEqual([])
    expect(enquiryGuardsMissing()).toEqual([])
    expect(log.error).toHaveBeenCalledTimes(1)
  })
  it("stays quiet off Vercel", () => {
    vi.stubEnv("VERCEL", "")
    vi.stubEnv("VERCEL_ENV", "")
    enquiryGuardsMissing()
    expect(log.error).not.toHaveBeenCalled()
  })
  it("is empty in production when every key is set", () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("TURNSTILE_SECRET_KEY", "s")
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "u")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "t")
    expect(enquiryGuardsMissing()).toEqual([])
  })
})
