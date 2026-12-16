import { z } from "zod"

/** Article slugs: lowercase words joined by single hyphens, capped so no one can mint huge Redis keys. */
export const SlugSchema = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export const EmailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email())

/**
 * Discovery chat history. A full session is an intro, 5 questions, 5 answers and a close,
 * so 14 turns leaves headroom; anything longer is not the site's own client.
 */
export const ChatMessagesSchema = z
  .array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().trim().min(1).max(4000),
    }),
  )
  .max(14)

/** Reads a JSON body no larger than maxBytes. Returns a Response to send back when it can't. */
export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const fail = (status: number, error: string) => ({ ok: false as const, response: Response.json({ error }, { status }) })
  if (!(request.headers.get("content-type") ?? "").startsWith("application/json")) {
    return fail(415, "Unsupported content type.")
  }
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return fail(413, "That request is too large.")
  try {
    const text = await request.text()
    if (new TextEncoder().encode(text).byteLength > maxBytes) return fail(413, "That request is too large.")
    return { ok: true, body: JSON.parse(text) }
  } catch {
    return fail(400, "That request could not be read.")
  }
}
