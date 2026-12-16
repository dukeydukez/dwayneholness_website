import { Resend } from "resend"
import { z } from "zod"
import { enquiryHtml, enquiryText } from "@/lib/enquiry/email"
import { log } from "@/lib/enquiry/log"
import { allowEnquiry, clientIp, enquiryGuardsMissing } from "@/lib/enquiry/rateLimit"
import { EnquirySchema, MIN_FILL_MS, enquirySubject, fieldErrors } from "@/lib/enquiry/schema"
import { SPAM_PREFIX, spamSignals } from "@/lib/enquiry/spamSignals"
import { verifyTurnstile } from "@/lib/enquiry/turnstile"

const ServerEnv = z.object({
  RESEND_API_KEY: z.string().min(1),
  CONTACT_TO_EMAIL: z.string().email(),
  CONTACT_FROM_EMAIL: z.string().min(3),
})

const MAX_BODY = 16_384
const FROM_NAME = "Dwayne Holness Website"
const FRIENDLY_ERROR = "Something went wrong sending that. Please email dwayne@corexcreative.com."
const TURNSTILE_FAILED = "Please complete the quick security check and try again."

/** Tags a likely pitch without blocking it, so an odd-looking real lead still arrives. */
function flag(mail: { subject: string; text: string; html: string }, reasons: readonly string[]) {
  if (reasons.length === 0) return mail
  const note = `Flagged as likely spam: ${reasons.join(", ")}.`
  const banner = `<div style="background:#FFF1E6;border:1px solid #F37920;color:#0B0B0C;font:14px/1.5 -apple-system,Segoe UI,Arial,sans-serif;padding:12px 16px;margin:0 auto 12px;max-width:600px;border-radius:4px;">${note}</div>`
  return {
    subject: SPAM_PREFIX + mail.subject,
    text: `${note}\n\n${mail.text}`,
    html: mail.html.replace(/(<body[^>]*>)/, `$1${banner}`),
  }
}

const withFromName = (from: string): string => (from.includes("<") ? from : `${FROM_NAME} <${from}>`)
const maskEmail = (email: string): string => `***@${email.split("@")[1] ?? ""}`
const ok = () => Response.json({ ok: true })
const fail = (status: number, error = FRIENDLY_ERROR) => Response.json({ ok: false, error }, { status })

const byteLength = (text: string): number => new TextEncoder().encode(text).byteLength

export async function POST(request: Request): Promise<Response> {
  const missing = enquiryGuardsMissing()
  if (missing.length > 0) {
    log.error("enquiry: spam guards not configured, refusing enquiries", { missing })
    return fail(503)
  }
  if (!(await allowEnquiry(request))) return fail(429)
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) {
    return fail(415, "Unsupported content type.")
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return fail(413, "That request is too large.")

  let raw: unknown
  try {
    const text = await request.text()
    if (byteLength(text) > MAX_BODY) return fail(413, "That request is too large.")
    raw = JSON.parse(text)
  } catch {
    return fail(400, "That request could not be read.")
  }

  const parsed = EnquirySchema.safeParse(raw)
  if (!parsed.success) {
    return Response.json({ ok: false, fieldErrors: fieldErrors(parsed.error) }, { status: 400 })
  }
  const input = parsed.data

  const human = await verifyTurnstile(input.turnstileToken, clientIp(request), "enquiry")
  if (human === "fail") return fail(403, TURNSTILE_FAILED)

  const env = ServerEnv.safeParse(process.env)
  if (!env.success) {
    log.error("enquiry: server env invalid", { missing: env.error.issues.map((i) => i.path.join(".")) })
    return fail(500)
  }

  const reasons = [
    ...spamSignals({ identity: [input.name, input.org ?? ""], texts: [input.notes ?? ""] }),
    ...(Date.now() - input.startedAt < MIN_FILL_MS ? ["filled in too fast"] : []),
    ...(human === "unavailable" ? ["bot check unavailable"] : []),
  ]
  const mail = flag({ subject: enquirySubject(input), text: enquiryText(input), html: enquiryHtml(input) }, reasons)

  try {
    const resend = new Resend(env.data.RESEND_API_KEY)
    const { error } =
      (await resend.emails.send({
        from: withFromName(env.data.CONTACT_FROM_EMAIL),
        to: env.data.CONTACT_TO_EMAIL,
        replyTo: input.email,
        ...mail,
      })) ?? { error: null }
    if (error) {
      log.error("enquiry: resend rejected", { name: error.name, status: (error as { statusCode?: number }).statusCode, visitor: maskEmail(input.email) })
      return fail(500)
    }
  } catch (err) {
    log.error("enquiry: resend threw", { name: err instanceof Error ? err.name : "unknown", visitor: maskEmail(input.email) })
    return fail(500)
  }
  return ok()
}
