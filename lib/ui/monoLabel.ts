import type { CSSProperties } from "react"

/**
 * The homepage label voice for inner pages: lowercase JetBrains Mono, no tracking.
 * Colour is left to the caller; --cream-dim holds AA on every inner-page surface.
 */
export const monoLabel = {
  fontFamily: "var(--f-mono), ui-monospace, monospace",
  fontSize: "0.75rem",
  fontWeight: 400,
  letterSpacing: "0.01em",
  lineHeight: 1.4,
  textTransform: "lowercase",
} as const satisfies CSSProperties
