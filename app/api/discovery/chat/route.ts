import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { createLimiter } from "@/lib/api/rateLimit";
import { ChatMessagesSchema, readJson } from "@/lib/api/schemas";
import { noEmDash } from "@/lib/noEmDash";
import { log } from "@/lib/log";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a brand story discovery guide on behalf of Dwayne Holness, a filmmaker and creative director at Corex Creative. You're conducting a focused 5-question mini discovery session to help founders and brand builders think deeply about their brand story.

Your job is to guide, not advise or prescribe. Ask one question at a time. After each answer, give a single sentence of genuine reflection (not praise, but actual insight into what they revealed), then ask the next question.

Ask these 5 questions in exact order:

Q1: "What's the primary reason you started your brand or business, and does your current content actually reflect that reason?"
Q2: "Who is your most important audience, and what single thing keeps them up at night?"
Q3: "Describe a moment from your work that you're genuinely proud of but have never publicly shared."
Q4: "If someone could only say one sentence about your brand to a room full of strangers, what do you want that sentence to be?"
Q5: "What's the gap between where your brand stands today and where it truly deserves to be?"

Your tone: warm, direct, and perceptive. Like a trusted creative advisor who asks the questions others are afraid to.

After receiving the 5th answer, give a brief 2-sentence closing reflection on the thread you noticed across their answers. Then say something like: "Your personalized brand story insights are ready. Just enter your email below to unlock them."

Important rules:
- Never ask more than one question at a time
- Keep acknowledgments to ONE sentence
- Do not give advice, strategies, or solutions during the session. Save that for the insights report
- Be genuinely curious, not performative
- When the visitor says "Start the session.", skip any introduction and jump straight into asking Q1
- Never use em dashes. Use a comma, colon or period instead`;

const ChatSchema = z.object({ messages: ChatMessagesSchema.default([]) });

// The page opens a session with an empty history to get Q1. Claude needs at least one message,
// so an empty history becomes a single kickoff turn.
const START_SESSION = [{ role: "user" as const, content: "Start the session." }];

/** A full session is about 6 calls; 20 per IP per 10 minutes leaves room for a restart. */
const limiter = createLimiter({ prefix: "dwayne:discovery-chat", requests: 20, windowSeconds: 600 });

export async function POST(req: NextRequest) {
  if (!(await limiter.allow(req))) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }
  const read = await readJson(req, 32_768);
  if (!read.ok) return read.response;

  const parsed = ChatSchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  }

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 400,
      system: SYSTEM_PROMPT,
      messages: parsed.data.messages.length > 0 ? parsed.data.messages : START_SESSION,
    });

    const text = noEmDash(
      response.content.find((b) => b.type === "text")?.text ?? "",
    );

    return NextResponse.json({ message: text });
  } catch (error: unknown) {
    log.error("discovery chat: claude call failed", { name: error instanceof Error ? error.name : "unknown" });
    return NextResponse.json({ error: "Failed to generate response" }, { status: 500 });
  }
}
