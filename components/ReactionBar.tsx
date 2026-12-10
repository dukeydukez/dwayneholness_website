"use client";
import { okJson } from "@/lib/okJson";
import { useState, useEffect, useRef, useCallback } from "react";
import { monoLabel } from "@/lib/ui/monoLabel";

/** Mono text counters in the homepage label voice; the tap floats a "+1". */
const REACTIONS = [
  { type: "heart", label: "Love" },
  { type: "fire", label: "Fire" },
  { type: "lightbulb", label: "Insightful" },
  { type: "accurate", label: "Accurate" },
] as const;

const PLUS_ONE = "+1";

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Particle {
  id: number;
  x: number;
  y: number;
  text: string;
}

export default function ReactionBar({ slug }: { slug: string }) {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [bouncing, setBouncing] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    fetch(`/api/reactions/${encodeURIComponent(slug)}`)
      .then(okJson<{ reactions?: Record<string, number>; count?: number }>)
      .then((data) => setCounts(data.reactions ?? {}))
      .catch(() => setCounts({}));
  }, [slug]);

  const spawnParticles = useCallback((text: string, btnEl: HTMLButtonElement) => {
    if (prefersReducedMotion()) return;
    const rect = btnEl.getBoundingClientRect();
    const barRect = barRef.current?.getBoundingClientRect();
    if (!barRect) return;
    const cx = rect.left - barRect.left + rect.width / 2;
    const cy = rect.top - barRect.top + rect.height / 2;
    const newParticles: Particle[] = Array.from({ length: 1 }, () => ({
      id: nextId.current++,
      x: cx + (Math.random() - 0.5) * 20,
      y: cy,
      text,
    }));
    setParticles((p) => [...p, ...newParticles]);
    newParticles.forEach(({ id }) => {
      setTimeout(() => setParticles((p) => p.filter((q) => q.id !== id)), 900);
    });
  }, []);

  function handleReact(type: string, e: React.MouseEvent<HTMLButtonElement>) {
    setCounts((prev) => ({
      ...prev,
      [type]: ((prev ?? {})[type] ?? 0) + 1,
    }));
    spawnParticles(PLUS_ONE, e.currentTarget);
    setBouncing(type);
    setTimeout(() => setBouncing(null), 300);

    fetch(`/api/reactions/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    })
      .then(okJson<{ count?: number }>)
      .then((data) => {
        const count = data.count;
        if (typeof count === "number") {
          setCounts((prev) => ({ ...prev, [type]: count }));
        }
      })
      .catch(() => {
        setCounts((prev) => ({
          ...prev,
          [type]: Math.max(((prev ?? {})[type] ?? 1) - 1, 0),
        }));
      });
  }

  if (counts === null) return null;

  return (
    <div
      style={{
        marginTop: "3rem",
        paddingTop: "2.5rem",
        borderTop: "1px solid var(--line)",
      }}
    >
      <p style={{ ...monoLabel, color: "var(--cream-dim)", marginBottom: "1.25rem" }}>
        If this resonated
      </p>
      <div
        ref={barRef}
        style={{
          display: "flex",
          gap: "0.75rem",
          flexWrap: "wrap",
          position: "relative",
        }}
      >
        {REACTIONS.map(({ type, label }) => (
          <button className="rb-press"
            key={type}
            onClick={(e) => handleReact(type, e)}
            aria-label={label}
            title={label}
            style={{
              ...monoLabel,
              display: "flex",
              alignItems: "center",
              gap: "0.625rem",
              minHeight: "2.75rem",
              padding: "0 1rem",
              backgroundColor: "var(--graphite)",
              border: "1px solid var(--paper-faint)",
              color: "var(--cream-dim)",
              cursor: "pointer",
            }}
          >
            <span>{label}</span>
            <span
              style={{
                color: "var(--cream)",
                fontVariantNumeric: "tabular-nums",
                display: "inline-block",
                transform: bouncing === type ? "scale(1.25)" : "scale(1)",
                transition: "transform 0.3s cubic-bezier(0.34,1.56,0.64,1)",
              }}
            >
              {counts[type] ?? 0}
            </span>
          </button>
        ))}

        {/* Particles */}
        {particles.map((p) => (
          <span
            key={p.id}
            style={{
              position: "absolute",
              left: p.x,
              top: p.y,
              ...monoLabel,
              color: "var(--cream)",
              pointerEvents: "none",
              userSelect: "none",
              opacity: 0,
              animation: `reactionFloat_${p.id % 4} 0.9s ease-out forwards`,
            }}
          >
            {p.text}
          </span>
        ))}

        <style>{`
          @keyframes reactionFloat_0 { 0% { transform: translate(0,0) scale(1); opacity: 1; } 100% { transform: translate(-20px,-50px) scale(0.3); opacity: 0; } }
          @keyframes reactionFloat_1 { 0% { transform: translate(0,0) scale(1); opacity: 1; } 100% { transform: translate(15px,-55px) scale(0.3); opacity: 0; } }
          @keyframes reactionFloat_2 { 0% { transform: translate(0,0) scale(1); opacity: 1; } 100% { transform: translate(-8px,-45px) scale(0.3); opacity: 0; } }
          @keyframes reactionFloat_3 { 0% { transform: translate(0,0) scale(1); opacity: 1; } 100% { transform: translate(22px,-40px) scale(0.3); opacity: 0; } }
        `}</style>
      </div>
    </div>
  );
}
