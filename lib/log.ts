type Ctx = Record<string, unknown>

function emit(level: "error" | "info", msg: string, ctx?: Ctx): void {
  const line = JSON.stringify({ level, msg, ...(ctx ?? {}), ts: new Date().toISOString() })
  if (level === "error") console.error(line)
  else console.info(line)
}

/** Structured one-line JSON logs for API routes. Never pass a full email or IP here. */
export const log = {
  error: (msg: string, ctx?: Ctx): void => emit("error", msg, ctx),
  info: (msg: string, ctx?: Ctx): void => emit("info", msg, ctx),
}

/** "reader@example.com" -> "***@example.com" */
export const maskEmail = (email: string): string => `***@${email.split("@")[1] ?? ""}`
