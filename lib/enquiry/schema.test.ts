import { describe, it, expect } from "vitest"
import { EnquirySchema, FORMAT_LABEL, OFFER_LABEL, enquirySubject, fieldErrors } from "./schema"

const valid = {
  format: "strategy",
  offer: "brand-growth-session",
  name: "Ada",
  email: "ada@example.com",
  when: "This quarter",
  startedAt: 1,
}

describe("EnquirySchema", () => {
  it("accepts a minimal valid enquiry", () => {
    expect(EnquirySchema.safeParse({ ...valid, offer: undefined }).success).toBe(true)
  })
  it("rejects an unknown format, offer or when", () => {
    expect(EnquirySchema.safeParse({ ...valid, format: "nope" }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, offer: "nope" }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, when: "Someday" }).success).toBe(false)
  })
  it("limits name to 1-120 characters", () => {
    expect(EnquirySchema.safeParse({ ...valid, name: "" }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, name: "a".repeat(120) }).success).toBe(true)
    expect(EnquirySchema.safeParse({ ...valid, name: "a".repeat(121) }).success).toBe(false)
  })
  it("rejects control characters in name and org", () => {
    expect(EnquirySchema.safeParse({ ...valid, name: "Ada\nBcc: x" }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, org: "A\r\nB" }).success).toBe(false)
  })
  it("requires a valid email up to 200 characters", () => {
    expect(EnquirySchema.safeParse({ ...valid, email: "bad" }).success).toBe(false)
    const long = `${"a".repeat(190)}@example.com`
    expect(EnquirySchema.safeParse({ ...valid, email: long }).success).toBe(false)
  })
  it("limits org to 160 and notes to 4000", () => {
    expect(EnquirySchema.safeParse({ ...valid, org: "a".repeat(160) }).success).toBe(true)
    expect(EnquirySchema.safeParse({ ...valid, org: "a".repeat(161) }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, notes: "a".repeat(4000) }).success).toBe(true)
    expect(EnquirySchema.safeParse({ ...valid, notes: "a".repeat(4001) }).success).toBe(false)
  })
  it("requires a numeric startedAt and allows an optional token", () => {
    expect(EnquirySchema.safeParse({ ...valid, startedAt: "x" }).success).toBe(false)
    expect(EnquirySchema.safeParse({ ...valid, turnstileToken: "tok" }).success).toBe(true)
  })
})

describe("labels and subject", () => {
  it("labels formats and offers", () => {
    expect(FORMAT_LABEL).toEqual({ corex: "Founder film with Corex", speaking: "Keynote or panel", strategy: "Strategy & brand" })
    expect(OFFER_LABEL["creative-strategy-session"]).toBe("Creative Strategy Session")
    expect(OFFER_LABEL["production-strategy"]).toBe("Production & Strategy")
  })
  it("builds the subject with and without an offer", () => {
    const base = EnquirySchema.parse(valid)
    expect(enquirySubject(base)).toBe("New enquiry: Strategy & brand · Strategic Brand & Growth Session · Ada · This quarter")
    expect(enquirySubject({ ...base, offer: undefined })).toBe("New enquiry: Strategy & brand · Ada · This quarter")
  })
  it("flattens control characters in the subject name", () => {
    const base = { ...EnquirySchema.parse(valid), name: "Ada\nBcc: x" }
    expect(enquirySubject(base)).not.toMatch(/[\r\n]/)
  })
})

describe("fieldErrors", () => {
  it("maps the first issue per field", () => {
    const r = EnquirySchema.safeParse({ ...valid, name: "", email: "bad" })
    if (r.success) throw new Error("expected failure")
    const e = fieldErrors(r.error)
    expect(e.name).toBeTruthy()
    expect(e.email).toBeTruthy()
  })
})

describe("invisible direction characters", () => {
  it("rejects right-to-left overrides and isolates in the name and organization", () => {
    for (const ch of ["\u202E", "\u202A", "\u2066", "\u2069"]) {
      expect(EnquirySchema.safeParse({ ...valid, name: `Ada${ch}moc.evil` }).success).toBe(false)
      expect(EnquirySchema.safeParse({ ...valid, org: `Org${ch}` }).success).toBe(false)
    }
  })
  it("keeps joiners that real names and emoji use", () => {
    expect(EnquirySchema.safeParse({ ...valid, name: "\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645" }).success).toBe(true)
  })
  it("strips control and direction characters from notes but keeps line breaks and emoji", () => {
    const r = EnquirySchema.parse({ ...valid, notes: "line one\nline\u0000 two\u202Eevil \u{1F468}\u200D\u{1F469}" })
    expect(r.notes).toBe("line one\nline twoevil \u{1F468}\u200D\u{1F469}")
  })
})
