import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { LOADER_GATE_SCRIPT } from './loader-gate'
import '@/components/edit/Loader'

const run = () => new Function(LOADER_GATE_SCRIPT)()
const root = document.documentElement

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  root.className = ''
  window.history.replaceState({}, '', '/')
})
afterEach(() => vi.useRealTimers())

describe('loader gate script', () => {
  it('adds is-loading on the homepage when the flag is unset', () => {
    run()
    expect(root).toHaveClass('is-loading')
  })
  it('does nothing off the homepage', () => {
    window.history.replaceState({}, '', '/about')
    run()
    expect(root).not.toHaveClass('is-loading')
  })
  it('does nothing when the flag is set, unless ?loader=1', () => {
    sessionStorage.setItem('dh-loader', '1')
    run()
    expect(root).not.toHaveClass('is-loading')
    window.history.replaceState({}, '', '/?loader=1')
    run()
    expect(root).toHaveClass('is-loading')
  })
  it('does not treat ?loader=10 as a force', () => {
    sessionStorage.setItem('dh-loader', '1')
    window.history.replaceState({}, '', '/?loader=10')
    run()
    expect(root).not.toHaveClass('is-loading')
  })
  it('stores the fail-safe timer id on window', () => {
    run()
    expect(window.__dhLoaderFailsafe).toBeDefined()
  })
  it('fail-safe removes is-loading after 4 s', () => {
    run()
    vi.advanceTimersByTime(3999)
    expect(root).toHaveClass('is-loading')
    vi.advanceTimersByTime(2)
    expect(root).not.toHaveClass('is-loading')
  })
  it('survives blocked storage', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    run()
    expect(root).toHaveClass('is-loading')
    spy.mockRestore()
  })
})
