"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setStatus("success");
        setEmail("");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div
        style={{
          marginTop: "3rem",
          padding: "2.5rem",
          backgroundColor: "var(--graphite)",
          borderLeft: "3px solid var(--gold)",
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-display), Georgia, serif",
            fontSize: "1.25rem",
            fontWeight: 600,
            color: "var(--cream)",
            marginBottom: "0.5rem",
          }}
        >
          You&apos;re in.
        </p>
        <p style={{ fontSize: "0.9375rem", color: "var(--cream-dim)", lineHeight: 1.7 }}>
          You&apos;ll hear from me when there&apos;s something worth reading.
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        marginTop: "3rem",
        padding: "2.5rem",
        backgroundColor: "var(--graphite)",
        border: "1px solid var(--paper-faint)",
      }}
    >
      <p
        style={{
          fontSize: "0.6875rem",
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: "var(--gold)",
          fontWeight: 500,
          marginBottom: "0.75rem",
        }}
      >
        Stay in the loop
      </p>
      <p
        style={{
          fontFamily: "var(--font-display), Georgia, serif",
          fontSize: "1.375rem",
          fontWeight: 600,
          color: "var(--cream)",
          lineHeight: 1.2,
          marginBottom: "0.75rem",
          letterSpacing: "-0.01em",
        }}
      >
        Frameworks, not fluff.
      </p>
      <p
        style={{
          fontSize: "0.9375rem",
          color: "var(--cream-dim)",
          lineHeight: 1.7,
          marginBottom: "1.5rem",
          maxWidth: "50ch",
        }}
      >
        I write about building creative infrastructure, thought leadership systems, and
        the real work behind brand authority. No spam, no filler.
      </p>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <input
          type="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{
            flex: "1 1 240px",
            padding: "0.75rem 1.25rem",
            backgroundColor: "var(--graphite)",
            border: "1px solid var(--paper-faint)",
            color: "var(--cream)",
            fontSize: "0.9375rem",
          }}
        />
        <button className="rb-press"
          type="submit"
          disabled={status === "loading"}
          style={{
            padding: "0.75rem 2rem",
            backgroundColor: "var(--gold)",
            color: "var(--black)",
            fontSize: "0.75rem",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            fontWeight: 700,
            border: "none",
            cursor: status === "loading" ? "wait" : "pointer",
            ...(status === "loading" ? { opacity: 0.7 } : {}),
          }}
        >
          {status === "loading" ? "Joining..." : "Join"}
        </button>
      </form>
      <p style={{ fontSize: "0.75rem", color: "var(--cream-dim)", marginTop: "0.75rem" }}>
        Unsubscribe any time.{" "}
        <Link href="/privacy" style={{ color: "var(--cream-dim)", textDecoration: "underline", textUnderlineOffset: "3px" }}>
          Privacy
        </Link>
      </p>
      {status === "error" && (
        <p style={{ fontSize: "0.8125rem", color: "#ff8a7d", marginTop: "0.75rem" }}>
          Something went wrong. Please try again.
        </p>
      )}
    </div>
  );
}
