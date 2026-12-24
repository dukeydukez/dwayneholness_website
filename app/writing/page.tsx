import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WritingList from "./WritingList";
import { PAGE_SIZE, writingPageHref } from "@/lib/writingPages";
import { getAllArticles } from "@/lib/articles";

type Props = { searchParams: Promise<{ page?: string | string[] }> };

/** `?page=N` as a whole number; anything else (missing, junk, < 1) is page 1. */
function parsePage(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = parsePage((await searchParams).page);
  return {
    title: page === 1 ? "Thoughts | Dwayne Holness" : `Thoughts, page ${page} | Dwayne Holness`,
    description:
      "Essays and thinking from Dwayne Holness on filmmaking, brand strategy, and creative entrepreneurship.",
    alternates: { canonical: writingPageHref(page) },
  };
}

export default async function WritingPage({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const articles = getAllArticles();
  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  if (page > totalPages) notFound();
  return <WritingList articles={articles} page={page} />;
}
