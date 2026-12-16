import { NextRequest, NextResponse } from "next/server";
import { createLimiter } from "@/lib/api/rateLimit";
import { SlugSchema, readJson } from "@/lib/api/schemas";
import { z } from "zod";
import { redis, reactionKey, likesKey, REACTION_TYPES } from "@/lib/redis";
import type { ReactionType } from "@/lib/redis";
import { INITIAL_LIKES } from "@/lib/likes";

/** POST increments: 30 per IP per 10 minutes. */
const limiter = createLimiter({ prefix: "dwayne:reactions", requests: 30, windowSeconds: 600 });
const ReactionBodySchema = z.object({ type: z.enum(REACTION_TYPES) });
const tooMany = () =>
  NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

/** GET /api/reactions/[slug] — return all reaction counts */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const counts: Record<string, number> = {};
  await Promise.all(
    REACTION_TYPES.map(async (type) => {
      const val = await redis.get<number>(reactionKey(slug, type));
      counts[type] = val ?? 0;
    })
  );

  // Migrate legacy likes → heart if heart is 0 and old likes key exists
  if (counts.heart === 0) {
    const legacyLikes = await redis.get<number>(likesKey(slug));
    if (legacyLikes !== null && legacyLikes > 0) {
      await redis.set(reactionKey(slug, "heart"), legacyLikes);
      counts.heart = legacyLikes;
    } else if (INITIAL_LIKES[slug]) {
      await redis.set(reactionKey(slug, "heart"), INITIAL_LIKES[slug]);
      counts.heart = INITIAL_LIKES[slug];
    }
  }

  // Seed non-heart reactions to 1 if they haven't been set yet
  const SEED_TYPES: ReactionType[] = ["fire", "lightbulb", "accurate"];
  for (const t of SEED_TYPES) {
    if (counts[t] === 0) {
      const exists = await redis.exists(reactionKey(slug, t));
      if (!exists) {
        await redis.set(reactionKey(slug, t), 1);
        counts[t] = 1;
      }
    }
  }

  return NextResponse.json({ slug, reactions: counts });
}

/** POST /api/reactions/[slug] — increment a reaction type */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (!(await limiter.allow(req))) return tooMany();
  const { slug } = await params;
  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const read = await readJson(req, 1_024);
  if (!read.ok) return read.response;
  const parsed = ReactionBodySchema.safeParse(read.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Invalid reaction type. Must be one of: ${REACTION_TYPES.join(", ")}` },
      { status: 400 }
    );
  }
  const { type } = parsed.data;

  // Migrate legacy likes on first heart reaction if needed
  const key = reactionKey(slug, type);
  if (type === "heart") {
    const exists = await redis.exists(key);
    if (!exists) {
      const legacy = await redis.get<number>(likesKey(slug));
      const seed = legacy ?? INITIAL_LIKES[slug] ?? 0;
      if (seed > 0) await redis.set(key, seed);
    }
  }

  const count = await redis.incr(key);
  return NextResponse.json({ slug, type, count });
}
