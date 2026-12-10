import { beforeEach, describe, expect, it, vi } from "vitest"

const { allow, redis } = vi.hoisted(() => {
  process.env.BEEHIIV_API_KEY = "test-key"
  process.env.BEEHIIV_PUBLICATION_ID = "pub_test"
  return {
  allow: vi.fn(),
  redis: { get: vi.fn(), set: vi.fn(), incr: vi.fn(), exists: vi.fn(), sadd: vi.fn() },
  }
})
vi.mock("@/lib/api/rateLimit", () => ({ createLimiter: () => ({ allow }) }))
vi.mock("@/lib/redis", () => ({
  redis,
  REACTION_TYPES: ["heart", "fire", "lightbulb", "accurate"],
  reactionKey: (slug: string, type: string) => `reactions:${slug}:${type}`,
  viewsKey: (slug: string) => `views:${slug}`,
  likesKey: (slug: string) => `likes:${slug}`,
}))
vi.mock("@/lib/log", async (orig) => ({ ...(await orig<typeof import("@/lib/log")>()), log: { error: vi.fn(), info: vi.fn() } }))

import { NextRequest } from "next/server"
import * as views from "@/app/api/views/[slug]/route"
import * as reactions from "@/app/api/reactions/[slug]/route"

const json = (url: string, body: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
const bare = (url: string, method = "POST") => new NextRequest(`http://localhost${url}`, { method })
const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const LONG_SLUG = "a".repeat(121)

beforeEach(() => {
  allow.mockReset().mockResolvedValue(true)
  Object.values(redis).forEach((f) => f.mockReset())
  redis.incr.mockResolvedValue(1)
  redis.get.mockResolvedValue(0)
})

describe("views and reactions", () => {
  it("reject over-long slugs", async () => {
    expect((await views.POST(bare("/api/views/x"), params(LONG_SLUG))).status).toBe(400)
    expect((await views.GET(bare("/api/views/x", "GET"), params(LONG_SLUG))).status).toBe(400)
    expect((await reactions.GET(bare("/api/reactions/x", "GET"), params(LONG_SLUG))).status).toBe(400)
    expect((await reactions.POST(json("/api/reactions/x", { type: "heart" }), params(LONG_SLUG))).status).toBe(400)
    expect(redis.incr).not.toHaveBeenCalled()
  })

  it("rate limit view and reaction increments", async () => {
    allow.mockResolvedValue(false)
    expect((await views.POST(bare("/api/views/a"), params("a"))).status).toBe(429)
    expect((await reactions.POST(json("/api/reactions/a", { type: "heart" }), params("a"))).status).toBe(429)
    expect(redis.incr).not.toHaveBeenCalled()
  })

  it("rejects an unknown reaction type", async () => {
    const res = await reactions.POST(json("/api/reactions/a", { type: "__proto__" }), params("a"))
    expect(res.status).toBe(400)
    expect(redis.incr).not.toHaveBeenCalled()
  })

  it("still counts a valid view", async () => {
    const res = await views.POST(bare("/api/views/a"), params("a"))
    expect(res.status).toBe(200)
    expect(redis.incr).toHaveBeenCalledWith("views:a")
  })
})
