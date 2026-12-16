import { NextRequest, NextResponse } from "next/server";
import { createLimiter } from "@/lib/api/rateLimit";
import { SlugSchema } from "@/lib/api/schemas";
import { redis, viewsKey } from "@/lib/redis";

/** POST increments: 60 per IP per 10 minutes. */
const limiter = createLimiter({ prefix: "dwayne:views", requests: 60, windowSeconds: 600 });
const tooMany = () =>
  NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });

/** GET /api/views/[slug] — return current view count */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const count = (await redis.get<number>(viewsKey(slug))) ?? 0;
  return NextResponse.json({ slug, views: count });
}

/** POST /api/views/[slug] — increment view count by 1 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (!(await limiter.allow(req))) return tooMany();
  const { slug } = await params;
  if (!SlugSchema.safeParse(slug).success) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  const views = await redis.incr(viewsKey(slug));
  return NextResponse.json({ slug, views });
}
