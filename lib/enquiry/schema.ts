import { z } from "zod"

// Client-safe: no server-only imports. The dialog and the API route share this file.

export const FORMATS = ["corex", "speaking", "strategy"] as const
export const OFFERS = ["creative-strategy-session", "brand-growth-session", "production-strategy"] as const
export const WHEN_OPTIONS = ["This quarter", "Next six months", "Just exploring"] as const

export type Format = (typeof FORMATS)[number]
export type Offer = (typeof OFFERS)[number]
export type When = (typeof WHEN_OPTIONS)[number]

export const FORMAT_LABEL: Record<Format, string> = {
  corex: "Founder film with Corex",
  speaking: "Keynote or panel",
  strategy: "Strategy & brand",
}

export const OFFER_LABEL: Record<Offer, string> = {
  "creative-strategy-session": "Creative Strategy Session",
  "brand-growth-session": "Strategic Brand & Growth Session",
  "production-strategy": "Production & Strategy",
}

export const MIN_FILL_MS = 3000

// Control characters, plus the direction overrides and isolates that can make text display
// backwards (a subject line reading "moc.evil" as "live.com"). Joiners stay: names and emoji use them.
const NO_CONTROL = /^[^\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]*$/
// Notes keep line breaks and tabs; every other control or direction character is dropped.
const NOTES_STRIP = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g
const NO_CONTROL_MSG = "Remove line breaks and special characters."
const stripControl = (v: string): string => v.replace(/[\u0000-\u001f\u007f]/g, " ").trim()

export const EnquirySchema = z.object({
  format: z.enum(FORMATS, { message: "Pick what this is about." }),
  offer: z.enum(OFFERS).optional(),
  name: z.string().trim().min(1, "Tell me your name.").max(120, "Keep your name under 120 characters.").regex(NO_CONTROL, NO_CONTROL_MSG),
  email: z.string().trim().email("Enter a valid email address.").max(200, "Keep this under 200 characters."),
  org: z.string().trim().max(160, "Keep this under 160 characters.").regex(NO_CONTROL, NO_CONTROL_MSG).optional(),
  when: z.enum(WHEN_OPTIONS, { message: "Pick the timing that fits." }),
  notes: z
    .string()
    .transform((v) => v.replace(NOTES_STRIP, "").trim())
    .pipe(z.string().max(4000, "Keep this under 4000 characters."))
    .optional(),
  turnstileToken: z.string().max(2048).optional(),
  startedAt: z.number(),
})

export type Enquiry = z.infer<typeof EnquirySchema>
export type EnquiryFieldErrors = Partial<Record<keyof Enquiry, string>>

export function fieldErrors(error: z.ZodError): EnquiryFieldErrors {
  const out: EnquiryFieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof Enquiry | undefined
    if (key && !out[key]) out[key] = issue.message
  }
  return out
}

/** Control characters are flattened so a name can never inject a header line. */
export function enquirySubject(i: Pick<Enquiry, "format" | "offer" | "name" | "when">): string {
  const parts = [FORMAT_LABEL[i.format], ...(i.offer ? [OFFER_LABEL[i.offer]] : []), stripControl(i.name), i.when]
  return `New enquiry: ${parts.join(" · ")}`
}
