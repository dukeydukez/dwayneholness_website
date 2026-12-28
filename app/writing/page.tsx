import type { Metadata } from "next";
import WritingList from "./WritingList";
import { getAllArticles } from "@/lib/articles";

const TITLE = "Thoughts | Dwayne Holness";
const DESCRIPTION =
  "Essays and thinking from Dwayne Holness on filmmaking, brand strategy, and creative entrepreneurship.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/writing" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://dwayneholness.com/writing",
    siteName: "Dwayne Holness",
    type: "website",
    images: [{ url: "https://dwayneholness.com/images/og-image.png", width: 1200, height: 630, alt: "Thoughts by Dwayne Holness" }],
  },
};

export default function WritingPage() {
  const articles = getAllArticles();
  return <WritingList articles={articles} />;
}
