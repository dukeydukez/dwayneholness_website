"use client";
import { okJson } from "@/lib/okJson";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { Article } from "@/lib/articles";
import { INITIAL_LIKES } from "@/lib/likes";
import { formatDisplayDate } from "@/lib/dates";
import { monoLabel } from "@/lib/ui/monoLabel";
import { PAGE_SIZE, WRITING_TAGS, writingHref, type WritingTag, type WritingView } from "@/lib/writingPages";

/** Render a title string with \n line breaks. *Highlight* markers render as plain text (Route B: no accent words). */
function renderInlineTitle(text: string): React.ReactNode {
  const lines = text.split("\n");
  return lines.flatMap((line, lineIdx) => {
    const parts = line.split(/(\*[^*]+\*)/g);
    const rendered: React.ReactNode[] = parts.map((part) =>
      part.startsWith("*") && part.endsWith("*") ? part.slice(1, -1) : part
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
  articles: Article[];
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

  const pagerEdgeStyle = (disabled: boolean) => ({
    ...monoLabel,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "2.75rem",
    padding: "0 1.25rem",
    border: "1px solid",
    borderColor: disabled ? "var(--line)" : "var(--paper-faint)",
    color: "var(--cream-dim)",
    backgroundColor: "transparent",
    textDecoration: "none",
  });

  const sortBtnStyle = (active: boolean) => ({
    ...monoLabel,
    minHeight: "2.75rem",
    padding: "0 1rem",
    border: "1px solid",
    borderColor: active ? "var(--paper)" : "var(--paper-faint)",
    color: active ? "var(--ink)" : "var(--cream-dim)",
    backgroundColor: active ? "var(--paper)" : "transparent",
    cursor: "pointer" as const,
  });

  return (
    <div style={{ backgroundColor: "var(--black)", minHeight: "100vh", paddingTop: "6rem" }}>
      {/* Header */}
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "5rem 2rem 4rem",
          borderBottom: "1px solid var(--line)",
        }}
      >
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          style={{ ...monoLabel, color: "var(--cream-dim)", marginBottom: "1.5rem" }}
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
          Thinking out loud.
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
          <button onClick={() => handleTagChange(null)} aria-pressed={activeTag === null} className="rb-press" style={sortBtnStyle(activeTag === null)}>
            All
          </button>
          {WRITING_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => handleTagChange(activeTag === tag ? null : tag)}
              aria-pressed={activeTag === tag}
              className="rb-press" style={sortBtnStyle(activeTag === tag)}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Sort toggle */}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={() => handleSortChange("recent")} aria-pressed={sortMode === "recent"} className="rb-press" style={sortBtnStyle(sortMode === "recent")}>
            Recent
          </button>
          <button onClick={() => handleSortChange("popular")} aria-pressed={sortMode === "popular"} className="rb-press" style={sortBtnStyle(sortMode === "popular")}>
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
              <div className="rb-post">
                {/* Number */}
                <div style={{ ...monoLabel, color: "var(--cream-dim)", paddingTop: "0.25rem" }}>
                  {String((page - 1) * PAGE_SIZE + i + 1).padStart(2, "0")}
                </div>

                {/* Content */}
                <div>
                  <p style={{ ...monoLabel, color: "var(--cream-dim)", marginBottom: "0.5rem" }}>
                    {category}
                  </p>
                  <p
                    style={{
                      fontSize: "0.8125rem",
                      color: "var(--cream-dim)",
                      marginBottom: "0.875rem",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0 0.5rem",
                      alignItems: "center",
                    }}
                  >
                    <span>{formatDisplayDate(date)} · {readTime}</span>
                    {viewCounts[slug] > 0 && (
                      <span style={{ color: "var(--cream-dim)" }}>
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
                      className="rb-press"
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
                      { type: "heart", label: "Love" },
                      { type: "fire", label: "Fire" },
                      { type: "lightbulb", label: "Insightful" },
                      { type: "accurate", label: "Accurate" },
                    ] as const).map(({ type, label }) => (
                      <button
                        key={type}
                        onClick={(e) => handleListReaction(slug, type, e)}
                        aria-label={label}
                        title={label}
                        className="rb-press"
                        style={{
                          ...monoLabel,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          minHeight: "2.75rem",
                          padding: "0 0.75rem",
                          backgroundColor: "var(--graphite)",
                          border: "1px solid var(--paper-faint)",
                          color: "var(--cream-dim)",
                          cursor: "pointer",
                        }}
                      >
                        <span>{label}</span>
                        <span style={{ color: "var(--cream)", fontVariantNumeric: "tabular-nums" }}>{(reactionCounts[slug] ?? {})[type] ?? 0}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Arrow */}
                <Link
                  href={`/writing/${slug}`}
                  aria-label={`Read ${title.replace(/\*/g, "").replace(/\s+/g, " ").trim()}`}
                  className="rb-press rb-post__arrow"
                  style={{
                    fontSize: "1.5rem",
                    color: "var(--cream-dim)",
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
          <nav className="rb-pager" aria-label="Pages">
            {page === 1 ? (
              <span aria-disabled="true" className="rb-press rb-pager__prev" style={pagerEdgeStyle(true)}>
                ← Prev
              </span>
            ) : (
              <Link href={pageHref(page - 1)} rel="prev" className="rb-press rb-pager__prev" style={pagerEdgeStyle(false)}>
                ← Prev
              </Link>
            )}

            <div className="rb-pager__nums">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <Link
                  key={p}
                  href={pageHref(p)}
                  className="rb-press"
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Page ${p}`}
                  style={{
                    ...monoLabel,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "2.75rem",
                    height: "2.75rem",
                    border: "1px solid",
                    borderColor: p === page ? "var(--paper)" : "var(--paper-faint)",
                    color: p === page ? "var(--ink)" : "var(--cream-dim)",
                    backgroundColor: p === page ? "var(--paper)" : "transparent",
                    textDecoration: "none",
                  }}
                >
                  {p}
                </Link>
              ))}
            </div>

            {page === totalPages ? (
              <span aria-disabled="true" className="rb-press rb-pager__next" style={pagerEdgeStyle(true)}>
                Next →
              </span>
            ) : (
              <Link href={pageHref(page + 1)} rel="next" className="rb-press rb-pager__next" style={pagerEdgeStyle(false)}>
                Next →
              </Link>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
