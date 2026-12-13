import type { Metadata } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ScrollToTop from "@/components/ScrollToTop";
import NewsletterPopup from "@/components/NewsletterPopup";
import DiscoveryChat from "@/components/DiscoveryChat";
import ReadingProgressBar from "@/components/ReadingProgressBar";
import { PostHogProvider } from "./providers";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": "https://dwayneholness.com/#person",
      name: "Dwayne Holness",
      alternateName: "Dukeydukez",
      url: "https://dwayneholness.com",
      mainEntityOfPage: "https://dwayneholness.com/about",
      description:
        "Dwayne Holness is a filmmaker and the founder of Corex Creative, a legacy storytelling agency for purpose-driven leaders.",
      jobTitle: "Founder and Creative Director",
      image: "https://dwayneholness.com/images/DH1.png",
      award: [
        "CIBC Entrepreneurship Award, BlackNorth Initiative (2026)",
        "2026 Jamaican Diaspora Impact Award, Consulate General of Jamaica, Toronto",
        "Distinguished Men of Honour, Black Business and Professional Association (2016)",
        "Youth Arts Award, ArtReach Toronto (2012)",
        "Building Community through the Arts Award, Identify 'N' Impact Awards, City of Toronto (2011)",
      ],
      alumniOf: {
        "@type": "CollegeOrUniversity",
        name: "Humber College",
        url: "https://humber.ca",
      },
      worksFor: { "@id": "https://corexcreative.com/#organization" },
      founder: { "@id": "https://corexcreative.com/#organization" },
      sameAs: [
        "https://www.linkedin.com/in/dwayneholness",
        "https://www.instagram.com/dukeydukez/",
        "https://x.com/dukeydukez",
        "https://www.facebook.com/MrHolness",
        "https://www.imdb.com/name/nm5163773/",
        "https://www.wikidata.org/wiki/Q142125748",
      ],
      knowsAbout: [
        "Brand Strategy",
        "Media Infrastructure",
        "Thought Leadership",
        "Documentary Filmmaking",
        "Creative Direction",
      ],
    },
    {
      "@type": "Organization",
      "@id": "https://corexcreative.com/#organization",
      name: "Corex Creative Inc.",
      url: "https://corexcreative.com",
      founder: { "@id": "https://dwayneholness.com/#person" },
    },
    {
      "@type": "WebSite",
      "@id": "https://dwayneholness.com/#website",
      url: "https://dwayneholness.com",
      name: "Dwayne Holness",
      publisher: { "@id": "https://dwayneholness.com/#person" },
    },
    {
      "@type": "ProfessionalService",
      "@id": "https://dwayneholness.com/#service",
      name: "Dwayne Holness — Brand Architecture & Strategy",
      url: "https://dwayneholness.com/packages",
      provider: { "@id": "https://dwayneholness.com/#person" },
      areaServed: { "@type": "Country", name: "Canada" },
      serviceType: [
        "Brand Strategy",
        "Content Infrastructure",
        "Keynote Speaking",
        "Creative Direction",
      ],
    },
  ],
};

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dwayneholness.com"),
  title: "Dwayne Holness | Award-Winning Entrepreneur · Founder · Speaker",
  description:
    "Award-winning entrepreneur Dwayne Holness, founder of Corex Creative and 2026 CIBC Entrepreneurship Award recipient, helps founders and enterprise brands build media systems that compound authority.",
  keywords: ["award-winning entrepreneur", "Corex Creative", "speaker", "brand strategist", "thought leadership", "Toronto"],
  openGraph: {
    title: "Dwayne Holness | Award-Winning Entrepreneur · Founder · Speaker",
    description:
      "Award-winning entrepreneur Dwayne Holness, founder of Corex Creative and 2026 CIBC Entrepreneurship Award recipient, helps founders and enterprise brands build media systems that compound authority.",
    url: "https://dwayneholness.com",
    siteName: "Dwayne Holness",
    type: "website",
    images: [
      {
        url: "https://dwayneholness.com/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "Dwayne Holness | Award-Winning Entrepreneur · Founder · Speaker",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Dwayne Holness | Award-Winning Entrepreneur · Founder · Speaker",
    description: "Award-winning entrepreneur Dwayne Holness, founder of Corex Creative and 2026 CIBC Entrepreneurship Award recipient, helps founders and enterprise brands build media systems that compound authority.",
    images: ["https://dwayneholness.com/images/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}})()`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script
          defer
          data-domain="dwayneholness.com"
          src="https://plausible.io/js/script.js"
          strategy="afterInteractive"
        />
      </head>
      <body
        className="antialiased"
        style={{
          fontFamily: "var(--font-body), system-ui, sans-serif",
          backgroundColor: "var(--black)",
          color: "var(--cream)",
        }}
      >
        <PostHogProvider>
          <ReadingProgressBar />
          <Nav />
          <main>{children}</main>
          <Footer />
          <ScrollToTop />
          <NewsletterPopup />
          <DiscoveryChat />
        </PostHogProvider>
      </body>
    </html>
  );
}
