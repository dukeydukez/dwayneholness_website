import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WritingList from "./WritingList";
import { PAGE_SIZE, isFilteredView, parseWritingView, writingPageHref } from "@/lib/writingPages";
import { getAllArticles } from "@/lib/articles";

type Props = {
  searchParams: Promise<{ page?: string | string[]; tag?: string | string[]; sort?: string | string[] }>;
};

const DESCRIPTION =
  "Essays and thinking from Dwayne Holness on filmmaking, brand strategy, and creative entrepreneurship.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const view = parseWritingView(await searchParams);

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
      images: [{ url: "https://dwayneholness.com/images/og-route-b.jpg", width: 1200, height: 630, alt: "Thoughts by Dwayne Holness" }],
    },
  };
}

export default async function WritingPage({ searchParams }: Props) {
  const view = parseWritingView(await searchParams);
  const articles = getAllArticles();
  // Past-the-end is judged on the full list; the client clamps a filtered list to its last page.
  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  if (view.page > totalPages) notFound();
  return <WritingList articles={articles} view={view} />;
}
