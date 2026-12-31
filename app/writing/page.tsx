import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WritingList from "./WritingList";
import { PAGE_SIZE, isFilteredView, parseWritingView, writingPageHref } from "@/lib/writingPages";
import { getAllArticles } from "@/lib/articles";

type Props = {
  searchParams: Promise<{ page?: string | string[]; tag?: string | string[]; sort?: string | string[] }>;
};

const totalPagesOf = (count: number) => Math.max(1, Math.ceil(count / PAGE_SIZE));

const DESCRIPTION =
  "Essays and thinking from Dwayne Holness on filmmaking, brand strategy, and creative entrepreneurship.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const view = parseWritingView(await searchParams);
  if (view.page > totalPagesOf(getAllArticles().length)) notFound();

  // A tag or sort is the same articles reshuffled: point Google at the plain list instead.
  if (isFilteredView(view)) {
    return {
      title: view.tag ? `Thoughts on ${view.tag} | Dwayne Holness` : "Thoughts | Dwayne Holness",
      description: DESCRIPTION,
      alternates: { canonical: "/writing" },
      robots: { index: false, follow: true },
    };
  }

  return {
    title: view.page === 1 ? "Thoughts | Dwayne Holness" : `Thoughts, page ${view.page} | Dwayne Holness`,
    description: DESCRIPTION,
    alternates: { canonical: writingPageHref(view.page) },
    openGraph: {
      title: "Thoughts | Dwayne Holness",
      description: DESCRIPTION,
      url: `https://dwayneholness.com${writingPageHref(view.page)}`,
      siteName: "Dwayne Holness",
      type: "website",
      images: [{ url: "https://dwayneholness.com/images/og-image.png", width: 1200, height: 630, alt: "Thoughts by Dwayne Holness" }],
    },
  };
}

export default async function WritingPage({ searchParams }: Props) {
  const view = parseWritingView(await searchParams);
  // The list never shows article bodies, so leave them out of every page payload.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const articles = getAllArticles().map(({ content: _body, ...card }) => card);
  // Past-the-end is judged on the full list; the client clamps a filtered list to its last page.
  if (view.page > totalPagesOf(articles.length)) notFound();
  return <WritingList articles={articles} view={view} />;
}
