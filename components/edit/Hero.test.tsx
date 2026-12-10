import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

type Frame = (s: { y: number; vh: number; vw: number; max: number }) => void
const hooks: { frame: Frame | null; measure: (() => void) | null } = { frame: null, measure: null }
vi.mock('@/lib/edit/useScroll', () => ({
  useScrollFrame: (cb: Frame) => {
    hooks.frame = cb
  },
  useMeasure: (cb: () => void) => {
    hooks.measure = cb
  },
}))
const openExport = vi.fn()
vi.mock('@/lib/edit/exportStore', () => ({ openExport: (...a: unknown[]) => openExport(...a) }))

import { Hero } from './Hero'

const setup = (reduced = false) => {
  window.matchMedia = ((q: string) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
  const utils = render(<Hero />)
  const section = utils.container.querySelector('#sc-hero') as HTMLElement
  Object.defineProperty(section, 'offsetTop', { configurable: true, value: 0 })
  Object.defineProperty(section, 'offsetHeight', { configurable: true, value: window.innerHeight + 1000 })
  hooks.measure?.()
  return { ...utils, section }
}

describe('Hero', () => {
  beforeEach(() => {
    openExport.mockClear()
    hooks.frame = null
    hooks.measure = null
  })

  it('renders h1 "Dwayne Holness" in section #sc-hero data-clip Title', () => {
    const { section } = setup()
    expect(screen.getByRole('heading', { level: 1, name: 'Dwayne Holness' })).toBeInTheDocument()
    expect(section.tagName).toBe('SECTION')
    expect(section).toHaveAttribute('data-clip', 'Title')
  })

  it('hero image is next/image with priority and the full alt text', () => {
    setup()
    const img = screen.getByAltText('Dwayne Holness on a panel at the GODfidence Conference 2026, seen from the audience')
    expect(img.getAttribute('src')).toContain('_next/image')
    expect(img.getAttribute('src')).toContain(encodeURIComponent('/images/edit/stage/godfidence-DSC03413.jpg'))
    expect(img.getAttribute('loading')).not.toBe('lazy')
    expect(img.getAttribute('sizes')).toBeTruthy()
  })

  it('ambient copy is decorative and not priority', () => {
    const { container } = setup()
    const wrap = container.querySelector('.hero__ambient') as HTMLElement
    expect(wrap).toHaveAttribute('aria-hidden', 'true')
    const amb = wrap.querySelector('img') as HTMLElement
    expect(amb).toHaveAttribute('alt', '')
    expect(amb).toHaveAttribute('aria-hidden', 'true')
    expect(amb.getAttribute('loading')).toBe('lazy')
  })

  it('slate reads the site frame rate, 24', () => {
    const { container } = setup()
    expect(container.querySelector('.hero__slate')?.textContent).toBe('sc 01 · tk 07 · 2.39:1 · 24')
  })

  it('caption reads "a001 · GODfidence Conference 2026"', () => {
    setup()
    expect(screen.getByText('a001 · GODfidence Conference 2026')).toBeInTheDocument()
  })

  it('three bin doors with names "Tell your story with Corex", "Book Dwayne to speak", "Strategy & brand"', () => {
    setup()
    const corex = screen.getByRole('link', { name: 'Tell your story with Corex' })
    expect(corex).toHaveAttribute('href', 'https://corexcreative.com')
    expect(corex).toHaveAttribute('target', '_blank')
    expect(corex).toHaveAttribute('rel', 'noopener noreferrer')
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }))
    expect(openExport).toHaveBeenLastCalledWith('speaking')
    fireEvent.click(screen.getByRole('link', { name: 'Strategy & brand' }))
    expect(openExport).toHaveBeenLastCalledWith('strategy')
    openExport.mockClear()
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }), { ctrlKey: true })
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }), { metaKey: true })
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }), { shiftKey: true })
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }), { button: 1 })
    expect(openExport).not.toHaveBeenCalled()
  })

  it('bin thumbs match the preview', () => {
    const { container } = setup()
    const srcs = Array.from(container.querySelectorAll('.clip__thumb img')).map((i) => decodeURIComponent(i.getAttribute('src') ?? ''))
    expect(srcs[0]).toContain('/images/edit/bin/hodans-story.jpg')
    expect(srcs[1]).toContain('/images/edit/bin/godfidence-2026.jpg')
    expect(srcs[2]).toContain('/images/edit/bin/DH1.jpg')
  })

  it('frame callback at progress 0.62 translates top bar to -101% and bottom bar to 101%', () => {
    const { container } = setup()
    // heroLen = 1000; y = 620 -> progress 0.62
    hooks.frame!({ y: 620, vh: 800, vw: 1280, max: 5000 })
    const top = container.querySelector('.hero__bar-top') as HTMLElement
    const bot = container.querySelector('.hero__bar-bot') as HTMLElement
    expect(top.style.transform).toContain('-101%')
    expect(bot.style.transform).toContain('101%')
    expect(bot.style.transform).not.toContain('-101%')
    const pgm = container.querySelector('.hero__pgm') as HTMLElement
    expect(pgm.style.transform).toContain('scale(1.0434)')
    const name = container.querySelector('.hero__name') as HTMLElement
    expect(name.style.transform).toContain('-4.34vw')
  })

  it('keeps the bars closed and skips parallax under reduced motion', () => {
    const { container } = setup(true)
    hooks.frame!({ y: 900, vh: 800, vw: 1280, max: 5000 })
    const top = container.querySelector('.hero__bar-top') as HTMLElement
    expect(top.style.transform).toBe('')
    expect((container.querySelector('.hero__pgm') as HTMLElement).style.transform).toBe('')
    expect((container.querySelector('.hero__name') as HTMLElement).style.transform).toBe('')
  })
})
