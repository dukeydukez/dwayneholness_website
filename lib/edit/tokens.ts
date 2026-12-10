export const TOKENS = {
  graphite: "#131312",
  graphite2: "#1b1a18",
  graphite3: "#252421",
  bar: "#050505",
  ink: "#0b0b0a",
  paper: "#ece5d6",
  paperDim: "rgba(236,229,214,0.56)",
  paperFaint: "rgba(236,229,214,0.16)",
  line: "rgba(236,229,214,0.1)",
  red: "#e03a2b",
  redInk: "#b3261a",
} as const

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
export const EASE_CUT = "cubic-bezier(0.7, 0, 0.2, 1)"

export type TokenName = keyof typeof TOKENS
