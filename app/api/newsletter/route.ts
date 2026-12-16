import { z } from "zod"
import { createLimiter } from "@/lib/api/rateLimit"
import { EmailSchema, readJson } from "@/lib/api/schemas"
import { log, maskEmail } from "@/lib/log"
import { RETRY_TTL_SECONDS, retryKey } from "@/lib/newsletter"
import { redis } from "@/lib/redis"

const MAX_BODY = 2_048

const NewsletterSchema = z.object({ email: EmailSchema })

/** 5 sign-ups per IP in any 10-minute window. */
const limiter = createLimiter({ prefix: "dwayne:newsletter", requests: 5, windowSeconds: 600 })

const ok = () => Response.json({ success: true })
const fail = (status: number, error: string) => Response.json({ error }, { status })

/** Awaited, so a failure is known before we answer. */
async function subscribeToBeehiiv(email: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const apiKey = process.env.BEEHIIV_API_KEY
  const publicationId = process.env.BEEHIIV_PUBLICATION_ID
  if (!apiKey || !publicationId) return { ok: false, reason: "not configured" }

  try {
    const res = await fetch(`https://api.beehiiv.com/v2/publications/${publicationId}/subscriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        reactivate_existing: false,
        send_welcome_email: true,
        utm_source: "dwayneholness.com",
      }),
    })
    return res.ok ? { ok: true } : { ok: false, reason: `status ${res.status}` }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.name : "unknown" }
  }
}

/** POST /api/newsletter: subscribe an email. Answers the same way whether or not it was already on the list. */
export async function POST(request: Request): Promise<Response> {
  if (!(await limiter.allow(request))) return fail(429, "Too many requests. Please try again later.")
  const read = await readJson(request, MAX_BODY)
  if (!read.ok) return read.response

  const parsed = NewsletterSchema.safeParse(read.body)
  if (!parsed.success) return fail(400, "Enter a valid email address.")
  const { email } = parsed.data

  const result = await subscribeToBeehiiv(email)
  if (!result.ok) {
    log.error("newsletter: beehiiv subscribe failed, keeping a 30-day retry copy", {
      reason: result.reason,
      visitor: maskEmail(email),
    })
    try {
      await redis.set(retryKey(email), email, { ex: RETRY_TTL_SECONDS })
    } catch (err) {
      log.error("newsletter: retry copy failed", {
        name: err instanceof Error ? err.name : "unknown",
        visitor: maskEmail(email),
      })
    }
  }
  return ok()
}
