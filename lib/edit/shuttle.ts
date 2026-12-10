import { FPS, PX_PER_FRAME } from './timecode'

export type ShuttleKey = 'j' | 'k' | 'l'

/** Real-time playback speed in px/s (1x = 48). */
export const REALTIME_PX = FPS * PX_PER_FRAME
const MAX_SPEED = 8
const MAX_DT = 0.05

/** J/K/L shuttle: L doubles forward to 8x, J doubles in reverse, K stops. */
export function nextSpeed(speed: number, key: ShuttleKey): number {
  if (key === 'k') return 0
  if (key === 'l') {
    return speed > 0 ? Math.min(speed * 2, MAX_SPEED) : 1
  }
  return speed < 0 ? Math.max(speed * 2, -MAX_SPEED) : -1
}

/** Advance the scroll position one tick; stops only when moving past a boundary. */
export function stepShuttle(
  y: number,
  speed: number,
  dtSec: number,
  max: number,
): { y: number; speed: number } {
  const dt = Math.min(dtSec, MAX_DT)
  const next = Math.min(max, Math.max(0, y + speed * REALTIME_PX * dt))
  const atEnd = (speed < 0 && next <= 0) || (speed > 0 && next >= max)
  return { y: next, speed: atEnd ? 0 : speed }
}
