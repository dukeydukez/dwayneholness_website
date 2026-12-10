export const FPS = 24
/** One hour of frames at 24 fps; the sequence starts at 01:00:00:00. */
export const HOUR = 3600 * FPS
export const PX_PER_FRAME = 2

const pad = (n: number): string => String(n).padStart(2, '0')

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v))

/** Frames to HH:MM:SS:FF. Floors fractions, clamps negatives to zero. */
export function tc(frames: number): string {
  const f = Math.max(0, Math.floor(frames))
  const ff = f % FPS
  const totalSeconds = Math.floor(f / FPS)
  const ss = totalSeconds % 60
  const mm = Math.floor(totalSeconds / 60) % 60
  const hh = Math.floor(totalSeconds / 3600)
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`
}

/** Sequence timecode for a scroll offset in px. */
export function seqTc(scrollY: number): string {
  return tc(HOUR + scrollY / PX_PER_FRAME)
}

/** Cubic in-out easing on 0..1. */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Letterbox opening amount (0 closed, 1 open) over the first 62% of progress. */
export function letterboxOpen(progress: number): number {
  return easeInOut(clamp(progress / 0.62, 0, 1))
}
