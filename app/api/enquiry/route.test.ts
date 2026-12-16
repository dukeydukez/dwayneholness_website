import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const send = vi.fn()
vi.mock("resend", () => ({
  Resend: class {
    emails = { send }
  },
}))
vi.mock("@/lib/enquiry/log", () => ({ log: { error: vi.fn(), info: vi.fn() } }))

// Deterministic limiter: allows the first five calls per key, then refuses.
const hits = new Map<string, number>()
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: Object.assign(
    class {
      async limit(id: string) {
        const n = (hits.get(id) ?? 0) + 1
        hits.set(id, n)
        return { success: n <= 5 }
      }
    },
    { slidingWindow: () => "sliding" },
  ),
}))
vi.mock("@upstash/redis", () => ({ Redis: class {} }))

import { POST } from "./route"
import { log } from "@/lib/enquiry/log"
import { resetRateLimitForTests } from "@/lib/enquiry/rateLimit"

const FRIENDLY = "Something went wrong sending that. Please email dwayne@corexcreative.com."

const valid = () => ({
  format: "strategy",
  offer: "brand-growth-session",
  name: "Ada",
  email: "ada@example.com",
  when: "This quarter",
  notes: "A family foundation film about three generations.",
  startedAt: Date.now() - 10_000,
})

const req = (body: unknown, ip = "203.0.113.7") =>
  new Request("http://localhost/api/enquiry", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })

beforeEach(() => {
  hits.clear()
  resetRateLimitForTests()
  send.mockReset().mockResolvedValue({ data: { id: "1" }, error: null })
  vi.mocked(log.error).mockReset()
  vi.stubEnv("RESEND_API_KEY", "re_test")
  vi.stubEnv("CONTACT_TO_EMAIL", "inbox@example.test")
  vi.stubEnv("CONTACT_FROM_EMAIL", "site@example.test")
  vi.stubEnv("TURNSTILE_SECRET_KEY", "")
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("POST /api/enquiry", () => {
  it("400 when email invalid", async () => {
    const res = await POST(req({ ...valid(), email: "bad" }))
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.ok).toBe(false)
    expect(json.fieldErrors.email).toBeTruthy()
    expect(send).not.toHaveBeenCalled()
  })

  it("400 when name empty", async () => {
    const res = await POST(req({ ...valid(), name: "" }))
    expect(res.status).toBe(400)
    expect((await res.json()).fieldErrors.name).toBeTruthy()
  })

  it("200 and one Resend call with the right subject", async () => {
    const res = await POST(req(valid()))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(send).toHaveBeenCalledTimes(1)
    const arg = send.mock.calls[0][0]
    expect(arg.subject).toBe("New enquiry: Strategy & brand · Strategic Brand & Growth Session · Ada · This quarter")
    expect(arg.to).toBe("inbox@example.test")
    expect(arg.from).toBe("Dwayne Holness Website <site@example.test>")
    expect(arg.replyTo).toBe("ada@example.com")
    expect(arg.html).toContain("three generations")
  })

  it("keeps a from-name that is already set", async () => {
    vi.stubEnv("CONTACT_FROM_EMAIL", "Site <site@example.test>")
    await POST(req(valid()))
    expect(send.mock.calls[0][0].from).toBe("Site <site@example.test>")
  })

  it("subject prefixed [Likely spam] when notes contain an SEO pitch", async () => {
    const res = await POST(req({ ...valid(), notes: "Our SEO plan boosts rankings. Reply stop to unsubscribe" }))
    expect(res.status).toBe(200)
    const msg = send.mock.calls[0][0]
    expect(msg.subject.startsWith("[Likely spam] New enquiry:")).toBe(true)
    expect(msg.html).toContain("Flagged as likely spam")
  })

  it("flags, but still sends, a submission faster than 3 seconds", async () => {
    const res = await POST(req({ ...valid(), startedAt: Date.now() - 500 }))
    expect(res.status).toBe(200)
    expect(send.mock.calls[0][0].subject).toMatch(/^\[Likely spam\] /)
    expect(send.mock.calls[0][0].text).toContain("filled in too fast")
  })

  it("403 when Turnstile fails and secret is set", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret")
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }))))
    const res = await POST(req({ ...valid(), turnstileToken: "bad" }))
    expect(res.status).toBe(403)
    expect((await res.json()).ok).toBe(false)
    expect(send).not.toHaveBeenCalled()
  })

  it("sends untagged when Turnstile passes", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret")
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, action: "enquiry" }))))
    expect((await POST(req({ ...valid(), turnstileToken: "good" }))).status).toBe(200)
    expect(send.mock.calls[0][0].subject).not.toContain("[Likely spam]")
  })

  it("delivers, tagged, when Cloudflare is unreachable", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret")
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")))
    expect((await POST(req({ ...valid(), turnstileToken: "t" }))).status).toBe(200)
    expect(send.mock.calls[0][0].text).toContain("bot check unavailable")
  })

  it("skips Turnstile when secret is unset", async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal("fetch", fetchSpy)
    expect((await POST(req(valid()))).status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("429 after 5 requests in 10 minutes from one IP", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
    for (let i = 0; i < 5; i++) expect((await POST(req(valid()))).status).toBe(200)
    const res = await POST(req(valid()))
    expect(res.status).toBe(429)
    expect((await res.json()).ok).toBe(false)
    expect((await POST(req(valid(), "198.51.100.9"))).status).toBe(200)
  })

  it("503 in production when a guard key is missing, without sending", async () => {
    vi.stubEnv("VERCEL_ENV", "production")
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io")
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "tok")
    const res = await POST(req(valid()))
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ ok: false, error: FRIENDLY })
    expect(send).not.toHaveBeenCalled()
    expect(JSON.stringify(vi.mocked(log.error).mock.calls)).toContain("TURNSTILE_SECRET_KEY")
  })

  it("413 when a body under the character cap is over the byte cap", async () => {
    const notes = "\u{1F600}".repeat(4200)
    const body = JSON.stringify({ ...valid(), notes })
    expect(body.length).toBeLessThan(16_384)
    const res = await POST(
      new Request("http://localhost/api/enquiry", { method: "POST", headers: { "content-type": "application/json" }, body }),
    )
    expect(res.status).toBe(413)
  })

  it("500 with friendly copy when Resend throws, without leaking input", async () => {
    send.mockRejectedValue(new Error("boom"))
    const res = await POST(req(valid()))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ ok: false, error: FRIENDLY })
    const logged = JSON.stringify(vi.mocked(log.error).mock.calls)
    expect(logged).not.toContain("ada@example.com")
    expect(logged).not.toContain("three generations")
  })

  it("500 when Resend returns an error object, without logging its message", async () => {
    send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "secret detail", statusCode: 422 } })
    const res = await POST(req(valid()))
    expect(res.status).toBe(500)
    expect(JSON.stringify(vi.mocked(log.error).mock.calls)).not.toContain("secret detail")
  })

  it("500 when env missing, logged, no throw", async () => {
    vi.stubEnv("RESEND_API_KEY", "")
    const res = await POST(req(valid()))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ ok: false, error: FRIENDLY })
    expect(log.error).toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it("415 without a JSON content type", async () => {
    const r = new Request("http://localhost/api/enquiry", { method: "POST", body: "x" })
    expect((await POST(r)).status).toBe(415)
  })

  it("413 on a large content-length header or body", async () => {
    const r = new Request("http://localhost/api/enquiry", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": "20000" },
      body: "{}",
    })
    expect((await POST(r)).status).toBe(413)
    expect((await POST(req({ ...valid(), notes: "x".repeat(20_000) }))).status).toBe(413)
  })

  it("400 on malformed JSON", async () => {
    expect((await POST(req("{nope"))).status).toBe(400)
  })
})
