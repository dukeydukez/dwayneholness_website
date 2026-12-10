import { describe, expect, it } from "vitest"
import { spamSignals } from "@/lib/enquiry/spamSignals"

// The three messages that got past the Corex form, 22-24 Nov 2026.
const REAL_SPAM = [
  {
    identity: ["Emma Brown", "Digital Marketing Company"],
    texts: ["I emailed you earlier about our AI-driven SEO plan covering local and global rankings in one cost-effective package.\n\nReply stop to unsubscribe", "google"],
  },
  {
    identity: ["Nebojsa Sekulic", "https://www.animatelogo.com"],
    texts: ["I'm a freelance motion designer. I offer white-label animation services. See www.animatelogo.com/animations", "google"],
  },
  {
    identity: ["Adriana Kolar Weber", "Cocopat"],
    texts: [
      "We are interested in establishing a long-term partnership with an experienced digital marketing agency. We look forward to hearing from you.",
      "We are interested in establishing a long-term partnership with an experienced digital marketing agency. We look forward to hearing from you.",
    ],
  },
]

const REAL_REQUESTS = [
  { identity: ["Marcia Thompson", "Kimbourne EarlyON"], texts: ["Making the Crowns", "4-7", "Feb 10, 10am", "Toronto", "One child uses a wheelchair.", "Could you bring extra capes and mirrors? We loved your last visit."] },
  { identity: ["Jordan Lee", "Toronto Public Library, Malvern branch"], texts: ["Book reading", "Grades 1-3", "", "Malvern", "", "We saw you at the 519 Family Pride event."] },
  { identity: ["Sam Patel", "Patel Family Foundation"], texts: ["We're building a documentary about my father's 40 years running the shop and want it to outlast us."] },
]

describe("spamSignals", () => {
  it.each(REAL_SPAM.map((s, i) => [i, s] as const))("flags real spam sample %i", (_, sample) => {
    expect(spamSignals(sample).length).toBeGreaterThan(0)
  })
  it.each(REAL_REQUESTS.map((s, i) => [i, s] as const))("does not flag genuine request %i", (_, sample) => {
    expect(spamSignals(sample)).toEqual([])
  })
  it("names the reasons", () => {
    expect(spamSignals(REAL_SPAM[0])).toEqual(expect.arrayContaining(["unsubscribe wording", "sales pitch wording"]))
    expect(spamSignals(REAL_SPAM[1])).toContain("web address in name or organization")
    expect(spamSignals(REAL_SPAM[2])).toContain("same text pasted in two fields")
  })
})
