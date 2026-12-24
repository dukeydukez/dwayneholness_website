/** Articles per /writing page. Shared by the server page and the client list. */
export const PAGE_SIZE = 5;

/** The tag filters shown on /writing, in display order. */
export const WRITING_TAGS = [
  "Founder-Led Content",
  "Thought Leadership",
  "Entrepreneurship",
  "Brand Strategy",
  "Strategy",
  "Filmmaking",
] as const;

export type WritingTag = (typeof WRITING_TAGS)[number];
export type SortMode = "recent" | "popular";

/** What the reader is looking at. It all lives in the URL, so Back and reload restore it. */
export type WritingView = { page: number; tag: WritingTag | null; sort: SortMode };

type RawParams = { page?: string | string[]; tag?: string | string[]; sort?: string | string[] };

const first = (raw: string | string[] | undefined) => (Array.isArray(raw) ? raw[0] : raw);

/** Read the view from search params. Anything unknown falls back to the plain list. */
export function parseWritingView(params: RawParams): WritingView {
  const n = Number(first(params.page));
  const tag = first(params.tag);
  return {
    page: Number.isInteger(n) && n >= 1 ? n : 1,
    tag: (WRITING_TAGS as readonly string[]).includes(tag ?? "") ? (tag as WritingTag) : null,
    sort: first(params.sort) === "popular" ? "popular" : "recent",
  };
}

/** True when a tag or sort is applied: a reshuffled copy of the list, not a page to index. */
export const isFilteredView = (view: WritingView) => view.tag !== null || view.sort !== "recent";

/** The URL of a view. Defaults are left out, so page 1 of the plain list is just /writing. */
export function writingHref(view: Partial<WritingView>): string {
  const params = new URLSearchParams();
  if (view.tag) params.set("tag", view.tag);
  if (view.sort === "popular") params.set("sort", "popular");
  if (view.page && view.page > 1) params.set("page", String(view.page));
  const query = params.toString();
  return query ? `/writing?${query}` : "/writing";
}

/** The URL of page `n` of the plain list. */
export const writingPageHref = (n: number) => writingHref({ page: n });
