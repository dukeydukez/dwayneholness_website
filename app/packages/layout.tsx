import type { Metadata } from "next";

const SITE = "https://dwayneholness.com";
const TITLE = "Work With Dwayne | Dwayne Holness";
const IMAGE = `${SITE}/images/og-route-b.jpg`;
const DESCRIPTION =
  "Work with Dwayne Holness directly: creative strategy sessions and advisory packages for founders and brand leaders who need clear direction.";

// The page is a client component, so its metadata lives here. Without it the
// page inherits the homepage title and og:url, and Google files it as a duplicate.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/packages" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE}/packages`,
    siteName: "Dwayne Holness",
    type: "website",
    images: [{ url: IMAGE, width: 1200, height: 630, alt: TITLE }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [IMAGE] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
