import { test, expect } from "@playwright/test"

/**
 * Runs against the second dev server (playwright.config "turnstile" project), which has Cloudflare's
 * always-pass test site key, so the real widget loads under the real CSP from next.config.ts.
 */

const CF_ORIGIN = "https://challenges.cloudflare.com"

declare global {
  interface Window {
    __cspViolations?: string[]
  }
}

test("Turnstile loads under the CSP and the export submits with its token", async ({ page }) => {
  const consoleCsp: string[] = []
  page.on("console", (msg) => {
    const text = msg.text()
    if (/Content Security Policy|Refused to (load|frame|execute|connect)/i.test(text)) consoleCsp.push(text)
  })
  await page.addInitScript(() => {
    window.__cspViolations = []
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__cspViolations!.push(`${e.violatedDirective} ${e.blockedURI}`)
    })
    try {
      window.sessionStorage.setItem("dh-loader", "1")
    } catch {
      /* storage blocked */
    }
  })

  let body: Record<string, unknown> | null = null
  await page.route("**/api/enquiry", async (route) => {
    body = route.request().postDataJSON()
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) })
  })

  const res = await page.goto("/")
  const csp = res?.headers()["content-security-policy"] ?? ""
  expect(csp).toMatch(new RegExp(`script-src[^;]*${CF_ORIGIN}`))
  expect(csp).toMatch(new RegExp(`frame-src[^;]*${CF_ORIGIN}`))

  await expect(page.locator(".timeline .tclip").first()).toBeAttached()
  const form = page.locator("form.export")
  await form.scrollIntoViewIfNeeded()
  await expect(form.locator(".export__human")).toBeAttached()

  // The widget iframe comes from Cloudflare; it can sit in a shadow root, so look it up by frame URL.
  await expect
    .poll(() => page.frames().some((f) => f.url().startsWith(CF_ORIGIN)), { timeout: 20_000 })
    .toBe(true)

  await form.locator('input[name="name"]').fill("Turnstile Visitor")
  await form.locator('input[name="email"]').fill("turnstile@example.com")
  // The always-pass key issues a token without interaction; retry the click until the token is in.
  await expect
    .poll(
      async () => {
        if (body) return true
        await form.locator(".export__go").click()
        await page.waitForTimeout(500)
        return body !== null
      },
      { timeout: 20_000 },
    )
    .toBe(true)
  await expect(form.locator(".export__status")).toHaveText("exported · on its way to Dwayne", { timeout: 8000 })
  expect(body).toMatchObject({ name: "Turnstile Visitor", email: "turnstile@example.com" })
  expect(typeof (body as unknown as { turnstileToken?: unknown }).turnstileToken).toBe("string")

  // `next dev` evaluates code for React's dev tooling, which a CSP without 'unsafe-eval' reports. Production
  // builds do not, so dev-only eval reports are set aside; anything else (Cloudflare included) fails the test.
  const isDevEval = (v: string): boolean => /\beval\b|unsafe-eval/.test(v) && !v.includes(CF_ORIGIN)
  const violations = await page.evaluate(() => window.__cspViolations ?? [])
  expect(violations.filter((v) => !isDevEval(v))).toEqual([])
  expect(consoleCsp.filter((v) => !isDevEval(v))).toEqual([])
})
