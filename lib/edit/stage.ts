export interface Angle {
  readonly id: string
  readonly src: string
  readonly cap: string
  readonly w: number
  readonly h: number
}

export const CUT_MS = 2600
export const HOVER_HOLD_MS = 6000
export const CLICK_HOLD_MS = 9000

const base = '/images/edit/stage'

export const ANGLES: readonly Angle[] = [
  { id: 'a', src: `${base}/blacknorth-award-BNG2026-464.jpg`, cap: 'CIBC Entrepreneurship Award, BlackNorth Gala 2026', w: 1333, h: 2000 },
  { id: 'b', src: `${base}/BHMCorexCT-4621.jpg`, cap: 'Canadian Tire, Black History Month', w: 933, h: 1400 },
  { id: 'c', src: `${base}/CorexRBC-5088.jpg`, cap: 'IGNITE Conference 2026', w: 867, h: 1302 },
  { id: 'd', src: `${base}/tiff-nextwave-2024.jpg`, cap: 'TIFF Next Wave, 2024', w: 933, h: 1400 },
  { id: 'e', src: `${base}/xcelerate-2023.jpg`, cap: 'Xcelerate, 2023', w: 1120, h: 1400 },
  { id: 'f', src: `${base}/CorexRBC-5097.jpg`, cap: 'IGNITE Conference 2026', w: 865, h: 1297 },
]

export const TALKS: readonly string[] = [
  'Brand Architecture for Founders',
  'Building Thought Leadership Systems',
  'The Architecture of Creative Ecosystems',
  'From Content to Category Leader',
]

export const KEYNOTE_LINE = 'Be the architect, not the operator.'
