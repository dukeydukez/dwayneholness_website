import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { allow, redisSet, redisSadd } = vi.hoisted(() => ({
  allow: vi.fn(),
  redisSet: vi.fn(),
  redisSadd: vi.fn(),
}))
vi.mock("@/lib/api/rateLimit", () => ({ createLimiter: () => ({ allow }) }))
vi.mock("@/lib/redis", () => ({ redis: { set: redisSet, sadd: redisSadd } }))
vi.mock("@/lib/log", async (orig) => ({
  ...(await orig<typeof import("@/lib/log")>()),
  log: { error: vi.fn(), info: vi.fn() },
}))

import * as route from "./route"
import { log } from "@/lib/log"

const fetchMock = vi.fn()

function post(body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body)
  return new Request("http://localhost/api/newsletter", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.5", ...headers },
    body: text,
  })
}

beforeEach(() => {
  allow.mockReset().mockResolvedValue(true)
  redisSet.mockReset().mockResolvedValue("OK")
  redisSadd.mockReset()
  fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 201 }))
  vi.mocked(log.error).mockReset()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubEnv("BEEHIIV_API_KEY", "key")
  vi.stubEnv("BEEHIIV_PUBLICATION_ID", "pub_123")
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("GET /api/newsletter", () => {
  it("is not exported, so the subscriber count is no longer public", () => {
    expect("GET" in route).toBe(false)
  })
})

describe("POST /api/newsletter validation", () => {
  it("rejects a malformed email", async () => {
    const res = await route.POST(post({ email: "not-an-email" }))
    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects an email over 254 characters", async () => {
    const res = await route.POST(post({ email: `${"a".repeat(250)}@example.com` }))
    expect(res.status).toBe(400)
  })

  it("rejects a non-JSON content type", async () => {
    const res = await route.POST(post({ email: "a@example.com" }, { "content-type": "text/plain" }))
    expect(res.status).toBe(415)
  })

  it("rejects a body over 2 KB", async () => {
    const res = await route.POST(post({ email: "a@example.com", pad: "x".repeat(3000) }))
    expect(res.status).toBe(413)
  })

  it("rejects unreadable JSON", async () => {
    const res = await route.POST(post("{nope"))
    expect(res.status).toBe(400)
  })

  it("trims and lowercases before sending to Beehiiv", async () => {
    const res = await route.POST(post({ email: "  Reader@Example.COM " }))
    expect(res.status).toBe(200)
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body as string)
    expect(sent.email).toBe("reader@example.com")
  })
})

describe("POST /api/newsletter rate limit", () => {
  it("returns 429 when the limiter refuses", async () => {
    allow.mockResolvedValue(false)
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(429)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("POST /api/newsletter data handling", () => {
  it("awaits Beehiiv and does not add the email to the permanent Redis set", async () => {
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toContain("/publications/pub_123/subscriptions")
    expect(redisSadd).not.toHaveBeenCalled()
    expect(redisSet).not.toHaveBeenCalled()
  })

  it("stores a 30-day retry key when Beehiiv returns an error, and logs a masked email", async () => {
    fetchMock.mockResolvedValue(new Response("bad", { status: 500 }))
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(200)
    const hash = createHash("sha256").update("a@example.com").digest("hex")
    expect(redisSet).toHaveBeenCalledWith(`newsletter:retry:${hash}`, "a@example.com", { ex: 2_592_000 })
    const logged = JSON.stringify(vi.mocked(log.error).mock.calls)
    expect(logged).not.toContain("a@example.com")
    expect(logged).toContain("***@example.com")
  })

  it("stores a retry key when the Beehiiv call throws", async () => {
    fetchMock.mockRejectedValue(new Error("network"))
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(200)
    expect(redisSet).toHaveBeenCalledTimes(1)
  })

  it("stores a retry key when Beehiiv is not configured", async () => {
    vi.stubEnv("BEEHIIV_API_KEY", "")
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(redisSet).toHaveBeenCalledTimes(1)
  })

  it("still answers success when the retry write fails too", async () => {
    fetchMock.mockResolvedValue(new Response("bad", { status: 500 }))
    redisSet.mockRejectedValue(new Error("redis down"))
    const res = await route.POST(post({ email: "a@example.com" }))
    expect(res.status).toBe(200)
    expect(log.error).toHaveBeenCalledTimes(2)
  })
})

describe("POST /api/newsletter enumeration", () => {
  it("gives the same answer for a new and an already-subscribed email", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 201 }))
    const fresh = await route.POST(post({ email: "new@example.com" }))
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ errors: [{ message: "exists" }] }), { status: 400 }))
    const existing = await route.POST(post({ email: "old@example.com" }))
    expect(existing.status).toBe(fresh.status)
    expect(await existing.json()).toEqual(await fresh.json())
  })
})
