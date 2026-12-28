import type { Metadata } from "next";

const SITE = "https://dwayneholness.com";
const TITLE = "Speaking | Dwayne Holness";
const IMAGE = `${SITE}/images/og-route-b.jpg`;
const DESCRIPTION =
  "Dwayne Holness speaks on media infrastructure, legacy storytelling and building a creative business that lasts. Talks, interviews and booking.";

// The page is a client component, so its metadata lives here. Without it the
// page inherits the homepage title and og:url, and Google files it as a duplicate.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/speaking" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE}/speaking`,
    siteName: "Dwayne Holness",
    type: "website",
    images: [{ url: IMAGE, width: 1200, height: 630, alt: TITLE }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [IMAGE] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
