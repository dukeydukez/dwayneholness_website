type Rgba = { r: number; g: number; b: number; a: number }

const HEX = /^#([0-9a-f]{6})$/i
const RGBA = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i

function parse(color: string): Rgba {
  const c = color.trim()
  const hex = HEX.exec(c)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 }
  }
  const m = RGBA.exec(c)
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] }
  throw new Error(`Unsupported colour: ${color}`)
}

function luminance({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): number {
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG contrast ratio. rgba foregrounds are composited over bg first. */
export function contrastRatio(fg: string, bg: string): number {
  const back = parse(bg)
  const front = parse(fg)
  const mix = (f: number, b: number) => f * front.a + b * (1 - front.a)
  const composited = {
    r: mix(front.r, back.r),
    g: mix(front.g, back.g),
    b: mix(front.b, back.b),
  }
  const l1 = luminance(composited)
  const l2 = luminance(back)
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
  return (hi + 0.05) / (lo + 0.05)
}
