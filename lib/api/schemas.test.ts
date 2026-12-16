import { describe, expect, it } from "vitest"
import { readJson } from "./schemas"

const post = (body: string) =>
  new Request("http://localhost/api/x", { method: "POST", headers: { "content-type": "application/json" }, body })

describe("readJson", () => {
  it("measures the limit in bytes, not characters", async () => {
    // 400 four-byte emoji: 800 UTF-16 code units but 1,600 bytes
    const body = JSON.stringify({ t: "😀".repeat(400) })
    expect(body.length).toBeLessThan(1_024)
    const res = await readJson(post(body), 1_024)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.response.status).toBe(413)
  })

  it("accepts a body under the byte limit", async () => {
    const res = await readJson(post('{"type":"heart"}'), 1_024)
    expect(res).toEqual({ ok: true, body: { type: "heart" } })
  })
})
