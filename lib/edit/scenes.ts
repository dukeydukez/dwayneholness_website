import { FPS, tc } from './timecode'

export type SceneKey = 'hodan' | 'csa' | 'ctc' | 'lcbo'

export interface Scene {
  key: SceneKey
  client: string
  title: string
  log: string
  statNum: string
  statText: string
  href: string
  still: string
  alt: string
  /** aria-label on the media link */
  label: string
  durSec: number
  layout: 'wide' | 'left' | 'right' | 'last'
  /** Burn-in slate shown top left of the plate. */
  slate: string
}

export const SCRUB_FRAMES = 10

export const SCENES: ReadonlyArray<Scene> = [
  {
    key: 'hodan',
    client: 'cbc short docs',
    title: "Hodan's Story",
    log: 'A short documentary following Somali-Canadian journalist Hodan Nalayeh as she returns to Somalia, on a mission to spread light where many only see darkness.',
    statNum: 'CBC',
    statText: 'Aired on CBC. Written and directed by Dwayne Holness.',
    href: '/work/hodans-story',
    still: '/images/edit/stills/hodans-story.jpg',
    alt: "Hodan's Story title card, CBC Short Docs",
    label: "Hodan's Story, CBC Short Docs",
    durSec: 1807,
    layout: 'wide',
    slate: 'sc 02 · tk 1 · log',
  },
  {
    key: 'csa',
    client: 'csa group',
    title: 'Seven years in',
    log: 'Conference films, brand films and policy stories, including Policy Pathways 2025 and Building a Thriving Canadian Economy.',
    statNum: '7',
    statText: "years as CSA Group's film partner.",
    href: '/work',
    still: '/images/edit/stills/building-a-thriving-canadian-economy.jpg',
    alt: 'Guests in conversation at a CSA Group event',
    label: 'CSA Group films',
    durSec: 145,
    layout: 'left',
    slate: 'sc 03 · tk 4 · log',
  },
  {
    key: 'ctc',
    client: 'canadian tire',
    title: 'Black History Month 2024',
    log: 'Heritage month stories, Canadian Tire × MLSE and the films in between. Five years and still in the room.',
    statNum: '5',
    statText: 'years with Canadian Tire.',
    href: '/work',
    still: '/images/edit/stills/ctc-bhm-2024.jpg',
    alt: "Guests at Canadian Tire's Black History Month 2024 celebration, from the BEN film",
    label: 'Canadian Tire, Black History Month 2024',
    durSec: 123,
    layout: 'right',
    slate: 'sc 04 · tk 2 · log',
  },
  {
    key: 'lcbo',
    client: 'lcbo',
    title: 'Spirit of Sustainability',
    log: 'A brand film series about sustainability, told through story rather than statement. The crew mattered as much as the cut.',
    statNum: '51',
    statText: 'young Black professionals on our payroll across 5 films.',
    href: '/work/lcbo-spirit-of-sustainability',
    still: '/images/edit/stills/spirit-of-sustainability.jpg',
    alt: 'A large group celebrating on set, Spirit of Sustainability',
    label: 'LCBO, Spirit of Sustainability',
    durSec: 30,
    layout: 'last',
    slate: 'sc 05 · tk 3 · log',
  },
]

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** Pointer position 0..1 across the plate to a scrub frame index 0..n-1. */
export function scrubIndex(x01: number, n: number = SCRUB_FRAMES): number {
  return Math.min(n - 1, Math.max(0, Math.floor(clamp(x01, 0, 1) * n)))
}

/** Source timecode shown while scrubbing: the middle 84% of the film. */
export function scrubTc(x01: number, durSec: number): string {
  const x = clamp(x01, 0, 1)
  return tc((0.08 + 0.84 * x) * durSec * FPS)
}

export const scrubFrameSrc = (key: SceneKey, index: number): string =>
  `/images/edit/scrub/${key}/${String(index + 1).padStart(2, '0')}.jpg`
