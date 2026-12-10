import { log } from "@/lib/enquiry/log"

/**
 * Cloudflare Turnstile server-side check.
 * Docs: developers.cloudflare.com/turnstile/get-started/server-side-validation
 * Research notes: docs/research/2026-11-28-form-spam-turnstile.md
 */
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const TIMEOUT_MS = 5000

/**
 * pass: a person. fail: a bot or a bad/expired token (reject, the visitor can retry).
 * unavailable: Cloudflare couldn't answer (deliver, but tag it).
 * skipped: no secret configured (preview or local without keys).
 */
export type TurnstileResult = "pass" | "fail" | "unavailable" | "skipped"

type Siteverify = { success: boolean; action?: string; "error-codes"?: string[] }

export async function verifyTurnstile(token: unknown, ip: string, expectedAction: string): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return "skipped"
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return "fail"

  try {
    const res = await fetch(SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, response: token, ...(ip !== "unknown" ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) {
      log.error("turnstile: siteverify http error", { status: res.status })
      return "unavailable"
    }
    const data = (await res.json()) as Siteverify
    const codes = data["error-codes"] ?? []
    if (codes.includes("internal-error")) return "unavailable"
    if (codes.some((c) => c.includes("input-secret"))) {
      log.error("turnstile: secret rejected", { codes })
      return "unavailable"
    }
    // Cloudflare's test keys report no action, so only enforce it when one comes back.
    if (data.success && (!data.action || data.action === expectedAction)) return "pass"
    log.info("turnstile: rejected", { codes, action: data.action })
    return "fail"
  } catch (err) {
    log.error("turnstile: siteverify unreachable", { name: err instanceof Error ? err.name : "unknown" })
    return "unavailable"
  }
}
