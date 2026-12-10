import { describe, it, expect } from "vitest"
import { EnquirySchema } from "./schema"
import { enquiryHtml, enquiryText, escapeHtml } from "./email"

const valid = { format: "speaking", name: "Ada Lovelace", email: "ada+films@example.com", when: "Next six months", startedAt: 1 }
const render = (o: Record<string, unknown> = {}) => enquiryHtml(EnquirySchema.parse({ ...valid, ...o }))

describe("escapeHtml", () => {
  it("escapes markup characters and quotes", () => {
    expect(escapeHtml(`<b>"A&B"</b>'`)).toBe("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;&#39;")
  })
})

describe("enquiryHtml", () => {
  it("renders visitor input as text, never markup", () => {
    const html = render({ name: "Ada <script>", notes: "Line one\nLine two & more", org: "<i>Co</i>" })
    expect(html).not.toContain("<script>")
    expect(html).not.toContain("<i>Co")
    expect(html).toContain("Reply to Ada &lt;script&gt;")
    expect(html).toContain("Line one<br>Line two &amp; more")
  })
  it("shows the timing badge, format and offer", () => {
    const html = render({ offer: "production-strategy" })
    expect(html).toContain("Next six months")
    expect(html).toContain("Keynote or panel")
    expect(html).toContain("Production &amp; Strategy")
  })
  it("links the reply button with a literal @ and the subject filled in", () => {
    expect(render()).toContain(`mailto:ada%2Bfilms@example.com?subject=${encodeURIComponent("Re: Your enquiry to Dwayne Holness")}`)
  })
  it("handles missing org, offer and notes", () => {
    const html = render()
    expect(html).toContain("no organization given")
    expect(html).toContain("no notes")
  })
  it("points at Dwayne's site, with no remote assets", () => {
    const html = render()
    expect(html).toContain("Sent from the enquiry form on dwayneholness.com")
    expect(html).not.toMatch(/<img|https?:\/\//)
    expect(html).not.toContain("Corex Creative")
  })
})

describe("enquiryText", () => {
  it("lists every field, with fallbacks", () => {
    const t = enquiryText(EnquirySchema.parse(valid))
    expect(t).toContain("Name: Ada Lovelace")
    expect(t).toContain("Organization: none given")
    expect(t).toContain("Offer: none picked")
    expect(enquiryText(EnquirySchema.parse({ ...valid, notes: "hello", org: "Co", offer: "creative-strategy-session" }))).toContain("hello")
  })
})
