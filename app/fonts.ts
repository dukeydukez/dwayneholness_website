import localFont from "next/font/local"

export const display = localFont({
  src: "../public/fonts/ClashGrotesk-Variable.woff2",
  weight: "200 700",
  variable: "--f-display",
  display: "swap",
})

export const text = localFont({
  src: "../public/fonts/GeneralSans-Variable.woff2",
  weight: "200 700",
  variable: "--f-text",
  display: "swap",
})

export const mono = localFont({
  src: "../public/fonts/JetBrainsMono-400.woff2",
  weight: "400",
  variable: "--f-mono",
  display: "swap",
})
