import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { createLimiter } from "@/lib/api/rateLimit";
import { ChatMessagesSchema, EmailSchema, readJson } from "@/lib/api/schemas";
import { noEmDash } from "@/lib/noEmDash";
import { log, maskEmail } from "@/lib/log";
import { LEAD_TTL_SECONDS, leadKey } from "@/lib/discoveryLeads";
import { redis } from "@/lib/redis";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const BEEHIIV_API_KEY = process.env.BEEHIIV_API_KEY;
const BEEHIIV_PUBLICATION_ID = process.env.BEEHIIV_PUBLICATION_ID;
/** newsletter is the visitor's explicit opt-in (CASL): absent or false means no newsletter. */
const ResultsSchema = z.object({
  email: EmailSchema,
  messages: ChatMessagesSchema.default([]),
  newsletter: z.boolean().default(false),
});
type MessageParam = z.infer<typeof ChatMessagesSchema>[number];

/** One report per session; 3 per IP per 10 minutes. */
const limiter = createLimiter({ prefix: "dwayne:discovery-results", requests: 3, windowSeconds: 600 });

async function generateInsights(messages: MessageParam[]): Promise<string> {
  const response = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 800,
    system: `You are Dwayne Holness: filmmaker, creative director, and brand strategist at Corex Creative. You've just completed a discovery session with someone. Based on their answers, write a personalized brand story insights report.

Structure your response exactly like this:

[Opening: 2 sentences that name the specific thread or tension you noticed across their answers. Be specific, not generic.]

Your 3 Brand Story Insights:

1. [Title in 3-5 words]: [1-2 sentences of specific insight tied to what they actually said]

2. [Title in 3-5 words]: [1-2 sentences of specific insight tied to what they actually said]

3. [Title in 3-5 words]: [1-2 sentences of specific insight tied to what they actually said]

[Closing: 2 sentences. Name one clear next step they could take, and end with an invitation to book a strategy session at dwayneholness.com]

Tone: direct, warm, cinematic. Like a trusted advisor who sees them clearly. No corporate language. No generic advice. Make it feel written specifically for them. Never use em dashes; use a comma, colon or period instead.`,
    messages: [
      ...messages,
      {
        role: "user",
        content:
          "Based on everything I've shared, please write my personalized brand story insights.",
      },
    ],
  });

  return noEmDash(response.content.find((b) => b.type === "text")?.text ?? "");
}

async function syncToBeehiiv(email: string): Promise<void> {
  if (!BEEHIIV_API_KEY || !BEEHIIV_PUBLICATION_ID) return;

  const res = await fetch(
    `https://api.beehiiv.com/v2/publications/${BEEHIIV_PUBLICATION_ID}/subscriptions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${BEEHIIV_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        reactivate_existing: false,
        send_welcome_email: false,
        utm_source: "discovery-session",
      }),
    }
  );

  if (!res.ok) {
    log.error("discovery: beehiiv sync failed", { status: res.status, visitor: maskEmail(email) });
  }
}

export async function POST(req: NextRequest) {
  if (!(await limiter.allow(req))) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const read = await readJson(req, 32_768);
  if (!read.ok) return read.response;

  const parsed = ResultsSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
  }
  const { email, messages, newsletter } = parsed.data;

  let insights: string;
  try {
    insights = await generateInsights(messages);
  } catch (err) {
    log.error("discovery results: claude call failed", { name: err instanceof Error ? err.name : "unknown" });
    return NextResponse.json({ error: "Failed to generate insights" }, { status: 500 });
  }

  // Store the lead with its consent choice (expires 24 months after the latest report); add to the newsletter only if they opted in.
  // Non-blocking for the response.
  Promise.all([
    redis.set(leadKey(email), JSON.stringify({ email, newsletter, timestamp: Date.now() }), {
      ex: LEAD_TTL_SECONDS,
    }),
    newsletter ? syncToBeehiiv(email) : Promise.resolve(),
  ]).catch((err) =>
    log.error("discovery: lead storage failed", { name: err instanceof Error ? err.name : "unknown", visitor: maskEmail(email) })
  );

  return NextResponse.json({ success: true, insights });
}
