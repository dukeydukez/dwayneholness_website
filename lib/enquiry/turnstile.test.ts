import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { verifyTurnstile } from "@/lib/enquiry/turnstile"

const reply = (body: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))

beforeEach(() => {
  process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA"
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.spyOn(console, "info").mockImplementation(() => {})
})
afterEach(() => {
  delete process.env.TURNSTILE_SECRET_KEY
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("verifyTurnstile", () => {
  it("skips when no secret is configured", async () => {
    delete process.env.TURNSTILE_SECRET_KEY
    expect(await verifyTurnstile("t", "1.2.3.4", "booking")).toBe("skipped")
  })
  it("fails a missing token without calling Cloudflare", async () => {
    const f = reply({ success: true })
    vi.stubGlobal("fetch", f)
    expect(await verifyTurnstile("", "1.2.3.4", "booking")).toBe("fail")
    expect(f).not.toHaveBeenCalled()
  })
  it("passes a good token and sends secret, token and IP", async () => {
    const f = reply({ success: true, action: "booking" })
    vi.stubGlobal("fetch", f)
    expect(await verifyTurnstile("tok", "1.2.3.4", "booking")).toBe("pass")
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ secret: "1x0000000000000000000000000000000AA", response: "tok", remoteip: "1.2.3.4" })
  })
  it("fails a token made for a different form", async () => {
    vi.stubGlobal("fetch", reply({ success: true, action: "signup" }))
    expect(await verifyTurnstile("tok", "1.2.3.4", "booking")).toBe("fail")
  })
  it("fails a spent or invalid token", async () => {
    vi.stubGlobal("fetch", reply({ success: false, "error-codes": ["timeout-or-duplicate"] }))
    expect(await verifyTurnstile("tok", "1.2.3.4", "booking")).toBe("fail")
  })
  it("treats Cloudflare trouble as unavailable, not a rejection", async () => {
    vi.stubGlobal("fetch", reply({ success: false, "error-codes": ["internal-error"] }))
    expect(await verifyTurnstile("tok", "x", "booking")).toBe("unavailable")
    vi.stubGlobal("fetch", reply({}, 503))
    expect(await verifyTurnstile("tok", "x", "booking")).toBe("unavailable")
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")))
    expect(await verifyTurnstile("tok", "x", "booking")).toBe("unavailable")
  })
  it("treats a bad secret as unavailable so real requests still arrive", async () => {
    vi.stubGlobal("fetch", reply({ success: false, "error-codes": ["invalid-input-secret"] }))
    expect(await verifyTurnstile("tok", "x", "booking")).toBe("unavailable")
  })
  describe("in production", () => {
    beforeEach(() => vi.stubEnv("VERCEL_ENV", "production"))
    it("passes a token for this form on this site", async () => {
      vi.stubGlobal("fetch", reply({ success: true, action: "booking", hostname: "dwayneholness.com" }))
      expect(await verifyTurnstile("tok", "x", "booking")).toBe("pass")
      vi.stubGlobal("fetch", reply({ success: true, action: "booking", hostname: "www.dwayneholness.com" }))
      expect(await verifyTurnstile("tok", "x", "booking")).toBe("pass")
    })
    it("fails a token that reports no action", async () => {
      vi.stubGlobal("fetch", reply({ success: true, hostname: "dwayneholness.com" }))
      expect(await verifyTurnstile("tok", "x", "booking")).toBe("fail")
    })
    it("fails a token solved on another site", async () => {
      vi.stubGlobal("fetch", reply({ success: true, action: "booking", hostname: "evil.example" }))
      expect(await verifyTurnstile("tok", "x", "booking")).toBe("fail")
      vi.stubGlobal("fetch", reply({ success: true, action: "booking" }))
      expect(await verifyTurnstile("tok", "x", "booking")).toBe("fail")
    })
  })
})
