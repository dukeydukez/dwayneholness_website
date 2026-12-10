export interface Select {
  src: string
  title: string
  note: string
  /** Intrinsic size in px; defaults to 1600x900. */
  w?: number
  h?: number
}

/** The 12 frames on the Selects strip, in strip order. */
export const SELECTS: ReadonlyArray<Select> = [
  { src: '/images/edit/stills/hodan-on-location.jpg', title: "Hodan's Story", note: 'cbc short docs' },
  { src: '/images/edit/archive/somalia-2015.jpg', title: 'On location', note: 'somalia, 2015', w: 1400, h: 933 },
  { src: '/images/edit/stills/soul-circle-writing-camp.jpg', title: 'Soul Circle Writing Camp', note: 'chronixx · documentary' },
  { src: '/images/edit/stills/canadian-tire-x-mlse.jpg', title: 'Canadian Tire × MLSE', note: 'brand film' },
  { src: '/images/edit/stills/policy-pathways-2025.jpg', title: 'Policy Pathways 2025', note: 'csa group' },
  { src: '/images/edit/stills/the-blackburns.jpg', title: 'The Blackburns', note: 'historica canada' },
  { src: '/images/edit/archive/pov-2017.jpg', title: 'Behind the camera', note: '2017', w: 1400, h: 933 },
  { src: '/images/edit/stills/spirit-of-inclusion.jpg', title: 'Spirit of Inclusion', note: 'lcbo' },
  { src: '/images/edit/stills/rewrite-your-story.jpg', title: 'Rewrite Your Story', note: 'face coalition' },
  { src: '/images/edit/archive/sumfest-2018.jpg', title: 'Sumfest', note: '2018', w: 1400, h: 933 },
  { src: '/images/edit/stills/the-jeweler-with-a-cult-following.jpg', title: 'The Jeweler With a Cult Following', note: 'founder story' },
  { src: '/images/edit/archive/uganda-2019.jpg', title: 'On location', note: 'uganda, 2019', w: 1400, h: 933 },
]
