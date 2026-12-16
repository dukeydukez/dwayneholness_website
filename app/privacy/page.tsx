import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";

// DRAFT FOR DWAYNE: wording to be approved before merge.
const EMAIL = "dwayne@corexcreative.com";
const DESCRIPTION = "What happens to your information when you visit dwayneholness.com, join the newsletter or use the discovery chat.";

export const metadata: Metadata = {
  title: "Privacy | Dwayne Holness",
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
};

const link: CSSProperties = { color: "var(--gold)", textDecoration: "underline", textUnderlineOffset: "4px" };
const h2: CSSProperties = {
  fontFamily: "var(--font-display), sans-serif",
  fontSize: "clamp(1.375rem, 2.4vw, 1.75rem)",
  fontWeight: 600,
  lineHeight: 1.2,
  letterSpacing: "-0.02em",
  color: "var(--cream)",
  margin: "3.5rem 0 1rem",
};
const list: CSSProperties = { paddingLeft: "1.5rem", margin: "0 0 1.25rem", listStyle: "disc" };

function Mail() {
  return (
    <a href={`mailto:${EMAIL}`} style={link}>
      {EMAIL}
    </a>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 style={h2}>{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div style={{ backgroundColor: "var(--black)", minHeight: "100vh", paddingTop: "6rem" }}>
      <article
        style={{
          maxWidth: "68ch",
          margin: "0 auto",
          padding: "5rem 2rem 7rem",
          fontSize: "1.0625rem",
          lineHeight: 1.7,
          color: "var(--cream-dim)",
        }}
      >
        <p
          style={{
            fontSize: "0.6875rem",
            letterSpacing: "0.25em",
            textTransform: "uppercase",
            color: "var(--gold)",
            fontWeight: 500,
            marginBottom: "1.5rem",
          }}
        >
          Effective December 16, 2026
        </p>
        <h1
          style={{
            fontFamily: "var(--font-display), sans-serif",
            fontSize: "clamp(2.5rem, 6vw, 5rem)",
            fontWeight: 700,
            lineHeight: 1.0,
            letterSpacing: "-0.025em",
            color: "var(--cream)",
            marginBottom: "2rem",
          }}
        >
          Privacy
        </h1>

        <p style={{ marginBottom: "1.25rem" }}>
          This page explains what happens to your information when you visit dwayneholness.com. I&apos;ve kept it short
          and plain.
        </p>

        <Section title="Who I am">
          <p style={{ marginBottom: "1.25rem" }}>
            This is my personal site. I&apos;m Dwayne Holness, and I&apos;m responsible for how personal information
            is handled here. You can reach me at <Mail />.
          </p>
        </Section>

        <Section title="What I collect">
          <p style={{ marginBottom: "1.25rem" }}>
            <strong>When you join the newsletter</strong>, I collect your email address. It goes to Beehiiv, the service
            that sends the newsletter. If Beehiiv can&apos;t be reached at that moment, the site keeps a backup copy of
            your address for up to 30 days so I can add you later. After 30 days that copy deletes itself. Sign-ups from
            before December 16, 2026 were also kept in a backup list. I&apos;m checking that every one of them is in
            Beehiiv, and then I&apos;ll delete that list.
          </p>
          <p style={{ marginBottom: "1.25rem" }}>
            <strong>When you use the discovery chat</strong>, your answers are sent to Anthropic, whose Claude model
            writes the replies and your insights report. I don&apos;t save the conversation on this site. If you enter
            your email to get the report, I keep that email with the date you sent it and whether you asked for the
            newsletter. I only add you to the newsletter on Beehiiv if you tick the box to ask for it.
          </p>
          <p style={{ marginBottom: "1.25rem" }}>
            <strong>When you send a form, view an article or react to one</strong>, the site briefly uses your IP
            address as a counter to stop spam and abuse. Each counter expires within about half an hour. View and reaction
            counts are totals per article. They don&apos;t record who you are.
          </p>
          <p style={{ marginBottom: "1.25rem" }}>
            <strong>When you browse</strong>, I use two analytics tools to understand which pages people read:
          </p>
          <ul style={list}>
            <li>
              <strong>Plausible</strong> counts visits without cookies and without collecting personal information.
            </li>
            <li>
              <strong>PostHog</strong> records page views, clicks and, on some visits, a replay of how the page was used.
              Anything you type into a form is hidden in those replays. PostHog stores an identifier in your browser so
              it can tell one visit from the next.
            </li>
          </ul>
          <p style={{ marginBottom: "1.25rem" }}>
            Your browser also remembers a few settings on your own device, like whether you closed the newsletter
            pop-up. That never leaves your device.
          </p>
        </Section>

        <Section title="Why I collect it">
          <p style={{ marginBottom: "1.25rem" }}>
            I use your email to send the newsletter if you asked for it. If you gave it in the discovery chat, I may
            also use it to follow up about your report. I use
            analytics to see what&apos;s worth writing more of. I don&apos;t sell or rent your information.
          </p>
        </Section>

        <Section title="Who handles it for me">
          <ul style={list}>
            <li>
              <strong>Vercel</strong> hosts the site. Like any web host, it keeps standard server logs, including IP
              addresses, for a limited time.
            </li>
            <li>
              <strong>Beehiiv</strong> holds the newsletter list and sends the emails.
            </li>
            <li>
              <strong>Upstash</strong> holds the spam counters, the 30-day newsletter backup, the discovery chat emails
              and the article view and reaction totals.
            </li>
            <li>
              <strong>Anthropic</strong> processes discovery chat answers to write the replies.
            </li>
            <li>
              <strong>Plausible</strong> and <strong>PostHog</strong> provide the analytics described above.
            </li>
            <li>
              <strong>YouTube</strong>, <strong>Vimeo</strong> and <strong>Google Calendar</strong> power the embedded
              videos and the booking link. They may set their own cookies and see your IP address when they load.
            </li>
          </ul>
          <p style={{ marginBottom: "1.25rem" }}>
            Some of these providers store or process data outside Canada, including in the United States. When that
            happens, your information is subject to the laws of that country. Each provider handles it under its own
            privacy terms.
          </p>
        </Section>

        <Section title="How long I keep it">
          <p style={{ marginBottom: "1.25rem" }}>
            You stay on the newsletter until you unsubscribe, using the link at the bottom of any issue. The Beehiiv
            backup copy expires after 30 days. Spam counters expire within about half an hour. Discovery chat emails are deleted
            automatically 24 months after you last used the chat, or sooner if you ask me.
          </p>
        </Section>

        <Section title="Your rights">
          <p style={{ marginBottom: "1.25rem" }}>
            Canada&apos;s private-sector privacy law, PIPEDA, gives you the right to ask me to:
          </p>
          <ul style={list}>
            <li>show you the personal information I hold about you</li>
            <li>correct anything that&apos;s wrong</li>
            <li>delete it, or stop using it (you can withdraw your consent at any time)</li>
          </ul>
          <p style={{ marginBottom: "1.25rem" }}>
            Email <Mail /> and I&apos;ll reply within 30 days. If you&apos;re not satisfied with my answer, you can
            complain to the Office of the Privacy Commissioner of Canada at{" "}
            <a href="https://www.priv.gc.ca" style={link}>
              priv.gc.ca
            </a>
            .
          </p>
        </Section>

        <Section title="Changes">
          <p style={{ marginBottom: "1.25rem" }}>
            If this policy changes, I&apos;ll update it here and change the date at the top.
          </p>
        </Section>
      </article>
    </div>
  );
}
