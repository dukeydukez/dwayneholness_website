// @vitest-environment node
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8")

describe("privacy page matches what the site actually does", () => {
  it("covers the enquiry form and the services it uses", () => {
    for (const name of ["enquiry", "Resend", "Cloudflare", "Turnstile", "Beehiiv", "Upstash", "Plausible", "PostHog"]) {
      expect(page, name).toContain(name)
    }
  })

  it("no longer describes features Route B removed", () => {
    for (const gone of ["discovery chat", "Anthropic", "Google Calendar", "pop-up"]) {
      expect(page.toLowerCase(), gone).not.toContain(gone.toLowerCase())
    }
  })

  it("takes effect on the Route B launch day", () => {
    expect(page).toContain("Effective December 31, 2026")
  })

  it("follows the site's house style: no em dashes", () => {
    expect(page).not.toContain("—")
  })
})
