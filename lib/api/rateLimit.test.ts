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
vi.mock("@/lib/log", () => ({ log: { error: vi.fn(), info: vi.fn() } }))

import { clientIp, createLimiter } from "./rateLimit"
import { log } from "@/lib/log"

const req = (headers: Record<string, string> = {}) => new Request("http://localhost/api/x", { headers })
let n = 0
const freshPrefix = () => `test-${++n}`

beforeEach(() => {
  limit.mockReset()
  ctor.mockReset()
  slidingWindow.mockClear()
  vi.mocked(log.info).mockReset()
  vi.mocked(log.error).mockReset()
})
afterEach(() => vi.unstubAllEnvs())

function withUpstash() {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
}

describe("clientIp", () => {
  it("takes the first forwarded address, then x-real-ip, then a shared bucket", () => {
    expect(clientIp(req({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5")
    expect(clientIp(req({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7")
    expect(clientIp(req())).toBe("unknown")
  })
})

describe("createLimiter", () => {
  it("uses an Upstash sliding window keyed by IP when configured", async () => {
    withUpstash()
    const limiter = createLimiter({ prefix: freshPrefix(), requests: 5, windowSeconds: 600 })
    limit.mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false })
    expect(await limiter.allow(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(true)
    expect(await limiter.allow(req({ "x-forwarded-for": "203.0.113.5" }))).toBe(false)
    expect(slidingWindow).toHaveBeenCalledWith(5, "600 s")
    expect(ctor).toHaveBeenCalledTimes(1)
    expect(limit).toHaveBeenCalledWith("203.0.113.5")
  })

  it("fails closed: falls back to the in-memory limiter when Redis errors", async () => {
    withUpstash()
    limit.mockRejectedValue(new Error("down"))
    const limiter = createLimiter({ prefix: freshPrefix(), requests: 2, windowSeconds: 600 })
    const r = req({ "x-forwarded-for": "203.0.113.9" })
    expect(await limiter.allow(r)).toBe(true)
    expect(await limiter.allow(r)).toBe(true)
    expect(await limiter.allow(r)).toBe(false)
    expect(log.error).toHaveBeenCalled()
  })

  it("treats an Upstash timeout answer as an outage and falls back to the in-memory limit", async () => {
    withUpstash()
    limit.mockResolvedValue({ success: true, reason: "timeout" })
    const limiter = createLimiter({ prefix: freshPrefix(), requests: 5, windowSeconds: 600 })
    const r = req({ "x-forwarded-for": "203.0.113.20" })
    for (let i = 0; i < 5; i++) expect(await limiter.allow(r)).toBe(true)
    expect(await limiter.allow(r)).toBe(false)
    expect(log.error).toHaveBeenCalled()
    expect(ctor).toHaveBeenCalledWith(expect.objectContaining({ timeout: 1500 }))
  })

  it("uses the in-memory limiter when Upstash is not configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
    const limiter = createLimiter({ prefix: freshPrefix(), requests: 1, windowSeconds: 600 })
    expect(await limiter.allow(req({ "x-forwarded-for": "198.51.100.1" }))).toBe(true)
    expect(await limiter.allow(req({ "x-forwarded-for": "198.51.100.1" }))).toBe(false)
    expect(await limiter.allow(req({ "x-forwarded-for": "198.51.100.2" }))).toBe(true)
    expect(limit).not.toHaveBeenCalled()
  })
})
