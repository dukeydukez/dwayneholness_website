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

import { allowEnquiry, clientIp, resetRateLimitForTests } from "./rateLimit"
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
  it("skips limiting and logs once when Upstash is not configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    expect(await allowEnquiry(req())).toBe(true)
    expect(await allowEnquiry(req())).toBe(true)
    expect(log.info).toHaveBeenCalledTimes(1)
    expect(limit).not.toHaveBeenCalled()
  })

  it("uses a 5 per 10 minute sliding window keyed by IP when configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
    limit.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false })
    expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(true)
    expect(await allowEnquiry(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(false)
    expect(slidingWindow).toHaveBeenCalledWith(5, "10 m")
    expect(ctor).toHaveBeenCalledTimes(1)
    expect(limit).toHaveBeenCalledWith("203.0.113.5")
  })

  it("lets the request through and logs when Redis fails", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
    limit.mockRejectedValue(new Error("down"))
    expect(await allowEnquiry(req())).toBe(true)
    expect(log.error).toHaveBeenCalled()
  })
})
