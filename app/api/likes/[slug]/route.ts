import { NextRequest, NextResponse } from "next/server";
import { createLimiter } from "@/lib/api/rateLimit";
import { SlugSchema } from "@/lib/api/schemas";
import { redis, likesKey } from "@/lib/redis";
import { INITIAL_LIKES } from "@/lib/likes";

/** POST increments: 30 per IP per 10 minutes. */
const limiter = createLimiter({ prefix: "dwayne:likes", requests: 30, windowSeconds: 600 });
const tooMany = () =>
  NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

/** GET /api/likes/[slug] — return current like count */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const key = likesKey(slug);
  let count = await redis.get<number>(key);

  // Seed from initial likes if this slug has never been stored
  if (count === null) {
    count = INITIAL_LIKES[slug] ?? 0;
    await redis.set(key, count);
  }

  return NextResponse.json({ slug, count });
}

/** POST /api/likes/[slug] — increment like count by 1, return new count */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (!(await limiter.allow(req))) return tooMany();
  const { slug } = await params;

  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const key = likesKey(slug);
  const exists = await redis.exists(key);

  // Seed first if this slug was never stored
  if (!exists) {
    const seed = INITIAL_LIKES[slug] ?? 0;
    await redis.set(key, seed);
  }

  const count = await redis.incr(key);
  return NextResponse.json({ slug, count });
}
