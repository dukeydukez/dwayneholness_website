"use client";
import { okJson } from "@/lib/okJson";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Article } from "@/lib/articles";

type ArticleCard = Omit<Article, "content">;
import { INITIAL_LIKES } from "@/lib/likes";
import { PAGE_SIZE, WRITING_TAGS, writingHref, type WritingTag, type WritingView } from "@/lib/writingPages";

/** Render a title string that may contain *highlighted* segments and \n line breaks. */
function renderInlineTitle(text: string): React.ReactNode {
  const lines = text.split("\n");
  return lines.flatMap((line, lineIdx) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    const rendered: React.ReactNode[] = parts.map((part, i) =>
      part.startsWith("*") && part.endsWith("*") ? (
        <em key={`${lineIdx}-${i}`} style={{ fontStyle: "italic", color: "var(--gold)" }}>
          {part.slice(1, -1)}
        </em>
      ) : (
        part
      )
    );
    if (lineIdx < lines.length - 1) rendered.push(<br key={`br-${lineIdx}`} />);
    return rendered;
  });
}

const ease = [0.25, 0.46, 0.45, 0.94] as const;

/**
 * Page, tag and sort all come from the URL (read on the server), so every page has a
 * crawlable address and Back, reload and shared links restore the same view.
 */
export default function WritingList({
  articles = [],
  view = { page: 1, tag: null, sort: "recent" },
}: {
  articles: ArticleCard[];
  view?: WritingView;
}) {
  const router = useRouter();
  const { page: requestedPage, tag: activeTag, sort: sortMode } = view;
  // slug → { heart: N, fire: N, lightbulb: N, accurate: N }
  const [reactionCounts, setReactionCounts] = useState<Record<string, Record<string, number>>>({});
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});

  // A page click re-renders on the server and hands over a new `articles` array with the
  // same slugs. Keying the fetch on the slugs keeps it to one round per visit.
  const slugKey = articles.map((a) => a.slug).join("|");

  // Fetch all reaction counts and view counts
  useEffect(() => {
    const slugs = slugKey ? slugKey.split("|") : [];
    Promise.all(
      slugs.map((slug) =>
        fetch(`/api/reactions/${encodeURIComponent(slug)}`)
          .then(okJson<{ reactions?: Record<string, number>; views?: number; count?: number }>)
          .then((data) => [slug, (data.reactions ?? {})] as const)
          .catch(() => [slug, { heart: INITIAL_LIKES[slug] ?? 0 }] as const)
      )
    ).then((pairs) => setReactionCounts(Object.fromEntries(pairs)));

    Promise.all(
      slugs.map((slug) =>
        fetch(`/api/views/${encodeURIComponent(slug)}`)
          .then(okJson<{ reactions?: Record<string, number>; views?: number; count?: number }>)
          .then((data) => [slug, (data.views ?? 0) as number] as const)
          .catch(() => [slug, 0] as const)
      )
    ).then((pairs) => setViewCounts(Object.fromEntries(pairs)));
  }, [slugKey]);

  function handleListReaction(slug: string, type: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setReactionCounts((prev) => ({
      ...prev,
      [slug]: { ...(prev[slug] ?? {}), [type]: ((prev[slug] ?? {})[type] ?? 0) + 1 },
    }));
    fetch(`/api/reactions/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    })
      .then(okJson<{ reactions?: Record<string, number>; views?: number; count?: number }>)
      .then((data) => {
        const count = data.count;
        if (typeof count === "number") {
          setReactionCounts((prev) => ({
            ...prev,
            [slug]: { ...(prev[slug] ?? {}), [type]: count },
          }));
        }
      })
      .catch(() => {
        setReactionCounts((prev) => ({
          ...prev,
          [slug]: {
            ...(prev[slug] ?? {}),
            [type]: Math.max(((prev[slug] ?? {})[type] ?? 1) - 1, 0),
          },
        }));
      });
  }

  const filtered = activeTag
    ? articles.filter((a) => a.tags.includes(activeTag))
    : articles;

  // Sort by mode
  const totalReactions = (slug: string) =>
    Object.values(reactionCounts[slug] ?? {}).reduce((sum, n) => sum + n, 0);
  const sorted = sortMode === "popular"
    ? [...filtered].sort((a, b) => {
        const scoreA = totalReactions(a.slug) + (viewCounts[a.slug] ?? 0);
        const scoreB = totalReactions(b.slug) + (viewCounts[b.slug] ?? 0);
        return scoreB - scoreA;
      })
    : filtered; // already sorted by date from server

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  // A tag filter can leave fewer pages than the URL asks for.
  const page = Math.min(requestedPage, totalPages);
  const paginated = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // The pager keeps the reader's tag and sort; a new tag or sort starts again at page 1.
  const pageHref = (p: number) => writingHref({ tag: activeTag, sort: sortMode, page: p });

  function handleTagChange(tag: WritingTag | null) {
    router.push(writingHref({ tag, sort: sortMode }), { scroll: false });
  }

  function handleSortChange(mode: WritingView["sort"]) {
    router.push(writingHref({ tag: activeTag, sort: mode }), { scroll: false });
  }

  const sortBtnStyle = (active: boolean) => ({
    fontSize: "0.6875rem" as const,
    letterSpacing: "0.14em",
    textTransform: "uppercase" as const,
    fontWeight: 600,
    padding: "0.4rem 1rem",
    border: "1px solid",
    borderColor: active ? "var(--gold)" : "rgba(200,194,180,0.2)",
    color: active ? "var(--gold)" : "var(--cream-dim)",
    backgroundColor: active ? "rgba(201,168,76,0.08)" : "transparent",
    cursor: "pointer" as const,
    transition: "all 0.2s ease",
  });

  const pagerEdgeStyle = (enabled: boolean) => ({
    fontSize: "0.6875rem" as const,
    letterSpacing: "0.14em",
    textTransform: "uppercase" as const,
    fontWeight: 600,
    padding: "0.5rem 1.25rem",
    textDecoration: "none" as const,
    border: "1px solid",
    borderColor: enabled ? "rgba(200,194,180,0.25)" : "rgba(200,194,180,0.1)",
    color: enabled ? "var(--cream-dim)" : "rgba(200,194,180,0.25)",
    backgroundColor: "transparent",
    cursor: enabled ? ("pointer" as const) : ("default" as const),
    transition: "all 0.2s ease",
  });

  return (
    <div style={{ backgroundColor: "var(--black)", minHeight: "100vh", paddingTop: "6rem" }}>
      {/* Header */}
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "5rem 2rem 4rem",
          borderBottom: "1px solid rgba(200,194,180,0.1)",
        }}
      >
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          style={{
            fontSize: "0.6875rem",
            letterSpacing: "0.25em",
            textTransform: "uppercase",
            color: "var(--gold)",
            fontWeight: 500,
            marginBottom: "1.5rem",
          }}
        >
          Thoughts
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease }}
          style={{
            fontFamily: "var(--font-display), Georgia, serif",
            fontSize: "clamp(3rem, 7vw, 6rem)",
            fontWeight: 700,
            lineHeight: 1.0,
            color: "var(--cream)",
            letterSpacing: "-0.025em",
            maxWidth: "16ch",
          }}
        >
          Thinking{" "}
          <em style={{ fontStyle: "italic", color: "var(--gold)" }}>
            out loud.
          </em>
        </motion.h1>
      </div>

      {/* Filters + Sort */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.25, ease }}
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "2.5rem 2rem 0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "1.5rem",
        }}
      >
        {/* Tag filters */}
        <div style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
          <button onClick={() => handleTagChange(null)} aria-pressed={activeTag === null} style={sortBtnStyle(activeTag === null)}>
            All
          </button>
          {WRITING_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => handleTagChange(activeTag === tag ? null : tag)}
              aria-pressed={activeTag === tag}
              style={sortBtnStyle(activeTag === tag)}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Sort toggle */}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={() => handleSortChange("recent")} aria-pressed={sortMode === "recent"} style={sortBtnStyle(sortMode === "recent")}>
            Recent
          </button>
          <button onClick={() => handleSortChange("popular")} aria-pressed={sortMode === "popular"} style={sortBtnStyle(sortMode === "popular")}>
            Popular
          </button>
        </div>
      </motion.div>

      {/* Post list */}
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 2rem 7rem" }}>
        <AnimatePresence mode="popLayout">
          {paginated.map(({ slug, category, date, readTime, title, excerpt }, i) => (
            <motion.div
              key={slug}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4, delay: i * 0.05, ease }}
              layout
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "4rem 1fr auto",
                  gap: "2rem",
                  padding: "3.5rem 0",
                  borderBottom: "1px solid rgba(200,194,180,0.08)",
                  alignItems: "start",
                }}
              >
                {/* Number */}
                <div
                  style={{
                    fontFamily: "var(--font-display), Georgia, serif",
                    fontSize: "0.75rem",
                    color: "var(--cream-dim)",
                    paddingTop: "0.25rem",
                    opacity: 0.5,
                  }}
                >
                  {String((page - 1) * PAGE_SIZE + i + 1).padStart(2, "0")}
                </div>

                {/* Content */}
                <div>
                  <p
                    style={{
                      fontSize: "0.6875rem",
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      color: "var(--gold)",
                      fontWeight: 500,
                      marginBottom: "0.5rem",
                    }}
                  >
                    {category}
                  </p>
                  <p
                    style={{
                      fontSize: "0.8125rem",
                      color: "var(--cream-dim)",
                      marginBottom: "0.875rem",
                      display: "flex",
                      gap: "0.75rem",
                      alignItems: "center",
                    }}
                  >
                    <span>{date} · {readTime}</span>
                    {viewCounts[slug] > 0 && (
                      <span style={{ opacity: 0.6 }}>
                        · {viewCounts[slug].toLocaleString()} views
                      </span>
                    )}
                  </p>
                  <h2
                    style={{
                      fontFamily: "var(--font-display), Georgia, serif",
                      fontSize: "clamp(1.375rem, 3vw, 2rem)",
                      fontWeight: 600,
                      lineHeight: 1.15,
                      marginBottom: "1rem",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    <Link
                      href={`/writing/${slug}`}
                      style={{ color: "var(--cream)", textDecoration: "none" }}
                    >
                      {renderInlineTitle(title)}
                    </Link>
                  </h2>
                  <p
                    style={{
                      fontSize: "0.9375rem",
                      color: "var(--cream-dim)",
                      lineHeight: 1.75,
                      marginBottom: "1.5rem",
                      maxWidth: "60ch",
                    }}
                  >
                    {excerpt}
                  </p>
                  {/* Reactions */}
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    {([
                      { type: "heart", emoji: "♥", label: "Love" },
                      { type: "fire", emoji: "🔥", label: "Fire" },
                      { type: "lightbulb", emoji: "💡", label: "Insightful" },
                      { type: "accurate", emoji: "🎯", label: "Accurate" },
                    ] as const).map(({ type, emoji, label }) => (
                      <button
                        key={type}
                        onClick={(e) => handleListReaction(slug, type, e)}
                        aria-label={label}
                        title={label}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.4rem",
                          padding: "0.4rem 0.75rem",
                          backgroundColor: "rgba(201,168,76,0.06)",
                          border: "1px solid rgba(201,168,76,0.25)",
                          color: "var(--gold)",
                          fontSize: "0.875rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          transition: "background-color 0.15s ease",
                          lineHeight: 1,
                        }}
                      >
                        <span style={{ fontSize: "0.9375rem" }}>{emoji}</span>
                        <span>{(reactionCounts[slug] ?? {})[type] ?? 0}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Arrow */}
                <Link
                  href={`/writing/${slug}`}
                  style={{
                    fontSize: "1.5rem",
                    color: "var(--gold)",
                    opacity: 0.6,
                    alignSelf: "center",
                    textDecoration: "none",
                  }}
                >
                  →
                </Link>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Pagination */}
        {totalPages > 1 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: "3rem",
              borderTop: "1px solid rgba(200,194,180,0.08)",
            }}
          >
            {page > 1 ? (
              <Link href={pageHref(page - 1)} rel="prev" style={pagerEdgeStyle(true)}>
                ← Prev
              </Link>
            ) : (
              <span aria-disabled="true" style={pagerEdgeStyle(false)}>
                ← Prev
              </span>
            )}

            <div style={{ display: "flex", gap: "0.5rem" }}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <Link
                  key={p}
                  href={pageHref(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "2rem",
                    height: "2rem",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    textDecoration: "none",
                    border: "1px solid",
                    borderColor: p === page ? "var(--gold)" : "rgba(200,194,180,0.15)",
                    color: p === page ? "var(--gold)" : "var(--cream-dim)",
                    backgroundColor: p === page ? "rgba(201,168,76,0.08)" : "transparent",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  {p}
                </Link>
              ))}
            </div>

            {page < totalPages ? (
              <Link href={pageHref(page + 1)} rel="next" style={pagerEdgeStyle(true)}>
                Next →
              </Link>
            ) : (
              <span aria-disabled="true" style={pagerEdgeStyle(false)}>
                Next →
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
