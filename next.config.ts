import type { NextConfig } from "next";

const securityHeaders = [
  // Prevent MIME-type sniffing
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Block page from loading in frames (clickjacking protection)
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Stop sending referrer info to cross-origin domains
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Restrict browser features
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // Content Security Policy
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next.js requires unsafe-inline for its inline scripts/styles
      // challenges.cloudflare.com serves the Turnstile script and its challenge iframe
      "script-src 'self' 'unsafe-inline' https://calendar.google.com https://plausible.io https://us-assets.i.posthog.com https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      // Allow images from self, data URIs (Next.js), and https sources (article images)
      "img-src 'self' data: https:",
      // iframes: YouTube, Vimeo, Google Calendar scheduling, Cloudflare Turnstile
      "frame-src https://www.youtube.com https://player.vimeo.com https://calendar.google.com https://challenges.cloudflare.com",
      "font-src 'self'",
      "connect-src 'self' https://plausible.io https://us.i.posthog.com https://us-assets.i.posthog.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  images: { qualities: [40, 50, 75] },
  // The Turnstile e2e server runs a second `next dev` beside the default one; a separate build dir avoids the dev lock.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
