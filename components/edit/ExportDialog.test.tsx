import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const capture = vi.fn()
vi.mock('posthog-js', () => ({ default: { capture: (...a: unknown[]) => capture(...a) } }))
vi.mock('@/lib/edit/useScroll', () => ({ scrollToEl: vi.fn() }))
vi.mock('@marsidev/react-turnstile', async () => {
  const React = await import('react')
  return {
    Turnstile: React.forwardRef(function Fake(
      props: { onSuccess?: (t: string) => void; onError?: () => void },
      ref: React.Ref<{ reset: () => void }>,
    ) {
      React.useImperativeHandle(ref, () => ({ reset: turnstileReset }))
      return <>
        <button type="button" data-testid="turnstile" onClick={() => props.onSuccess?.('tok-123')}>ts</button>
        <button type="button" data-testid="turnstile-error" onClick={() => props.onError?.()}>te</button>
      </>
    }),
  }
})
const turnstileReset = vi.fn()

import { RollCamera } from './RollCamera'
import { openExport, resetExport } from '@/lib/edit/exportStore'
import { scrollToEl } from '@/lib/edit/useScroll'

const okResponse = () => new Response(JSON.stringify({ ok: true }), { status: 200 })
const FALLBACK = 'Something went wrong sending that. Please email dwayne@corexcreative.com.'

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^file name/), 'Ada Lovelace')
  await user.type(screen.getByLabelText(/^destination/), 'ada@example.com')
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  capture.mockReset()
  turnstileReset.mockReset()
  resetExport()
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false,
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('ExportDialog', () => {
  it('labels: format, file name, source, destination, timeline, notes', () => {
    render(<RollCamera />)
    expect(screen.getByRole('group', { name: 'format' })).toBeInTheDocument()
    // Film-style labels stay on screen; screen readers also hear what each field asks for.
    expect(screen.getByRole('textbox', { name: 'file name (your name)' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'source (company or organization)' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'destination (your email)' })).toBeRequired()
    expect(screen.getByRole('group', { name: 'timeline' })).toBeInTheDocument()
    expect(screen.getByLabelText('notes')).toBeInTheDocument()
    expect(screen.getByText("Set the format, hit export. I'll take it from there.")).toBeInTheDocument()
    expect(document.getElementById('sc-roll')).toHaveAttribute('data-clip', 'Roll')
  })

  it('empty submit shows "export failed · check file name and destination" and focuses name', async () => {
    const user = userEvent.setup()
    render(<RollCamera />)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('status')).toHaveTextContent('export failed · check file name and destination')
    expect(screen.getByLabelText(/^file name/)).toHaveFocus()
    expect(screen.getByLabelText(/^file name/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/^file name/)).toHaveAccessibleDescription('Tell me your name.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('focuses destination when only the email is bad', async () => {
    const user = userEvent.setup()
    render(<RollCamera />)
    await user.type(screen.getByLabelText(/^file name/), 'Ada')
    await user.type(screen.getByLabelText(/^destination/), 'nope')
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('status')).toHaveTextContent('export failed · check destination')
    expect(screen.getByLabelText(/^destination/)).toHaveFocus()
  })

  it('valid submit posts the payload and shows "exported · on its way to Dwayne"', async () => {
    fetchMock.mockResolvedValue(okResponse())
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.type(screen.getByLabelText(/^source/), 'Acme')
    await user.type(screen.getByLabelText('notes'), 'A film')
    await user.click(screen.getByLabelText('Keynote or panel'))
    await user.click(screen.getByLabelText('Next six months'))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('exported · on its way to Dwayne'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/enquiry')
    expect(init.method).toBe('POST')
    const body = JSON.parse(init.body)
    expect(body).toMatchObject({
      format: 'speaking', name: 'Ada Lovelace', email: 'ada@example.com',
      org: 'Acme', when: 'Next six months', notes: 'A film',
    })
    expect(typeof body.startedAt).toBe('number')
    expect(capture).toHaveBeenCalledWith('export_sent', { format: 'speaking' })
  })

  it('does not call posthog on failure', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: false, error: 'Nope' }), { status: 429 }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Nope'))
    expect(capture).not.toHaveBeenCalled()
  })

  it('render fill runs at least 1200 ms (instant under reduced motion)', async () => {
    // Not reduced: matchMedia returns false for this run.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(okResponse())
    render(<RollCamera />)
    fireEvent.change(screen.getByLabelText(/^file name/), { target: { value: 'Ada' } })
    fireEvent.change(screen.getByLabelText(/^destination/), { target: { value: 'ada@example.com' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Export' })) })
    await act(async () => { await vi.advanceTimersByTimeAsync(1100) })
    expect(screen.getByRole('status')).not.toHaveTextContent('exported')
    expect(screen.getByRole('status')).toHaveTextContent('encoding')
    await act(async () => { await vi.advanceTimersByTimeAsync(300) })
    expect(screen.getByRole('status')).toHaveTextContent('exported · on its way to Dwayne')
    // button returns to idle later
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled()
  })

  it('under reduced motion the fill completes without waiting', async () => {
    fetchMock.mockResolvedValue(okResponse())
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('exported'), { timeout: 500 })
  })

  it('sends once on double submit', async () => {
    let resolve!: (r: Response) => void
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    const btn = screen.getByRole('button', { name: 'Export' })
    fireEvent.submit(btn.closest('form') as HTMLFormElement)
    fireEvent.submit(btn.closest('form') as HTMLFormElement)
    await user.click(screen.getByRole('button', { name: /Rendering/ }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: /Rendering/ })).toBeDisabled()
    await act(async () => { resolve(okResponse()) })
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('exported'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows failure and fallback on 500', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: false, error: FALLBACK }), { status: 500 }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(`export failed · ${FALLBACK}`))
    expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled()
    const links = screen.getAllByRole('link', { name: /dwayne@corexcreative\.com/ })
    expect(links.some((l) => l.getAttribute('href') === 'mailto:dwayne@corexcreative.com')).toBe(true)
    expect(screen.getByRole('link', { name: 'Email Dwayne directly' })).toBeVisible()
  })

  it('uses a generic message on network errors and non-JSON responses', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(FALLBACK))
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Export' })).toBeEnabled())
    expect(screen.getByRole('status')).toHaveTextContent(FALLBACK)
  })

  it('400 with an error and no fieldErrors reads export failed with the fallback link', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: false, error: 'Bad request body.' }), { status: 400 }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('export failed · Bad request body.'))
    expect(screen.getByRole('link', { name: 'Email Dwayne directly' })).toBeVisible()
  })

  it('holds the bar below 100% while a slow API is pending', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    vi.useFakeTimers()
    let resolve!: (r: Response) => void
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r }))
    render(<RollCamera />)
    fireEvent.change(screen.getByLabelText(/^file name/), { target: { value: 'Ada' } })
    fireEvent.change(screen.getByLabelText(/^destination/), { target: { value: 'ada@example.com' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Export/ })) })
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    expect(screen.getByRole('status')).toHaveTextContent('encoding · 90%')
    await act(async () => { resolve(okResponse()) })
    expect(screen.getByRole('status')).toHaveTextContent('exported · on its way to Dwayne')
  })

  it('unmounting mid-render stops the fill loop', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
    vi.useFakeTimers()
    fetchMock.mockReturnValue(new Promise<Response>(() => {}))
    const cancel = vi.spyOn(window, 'cancelAnimationFrame')
    const { unmount } = render(<RollCamera />)
    fireEvent.change(screen.getByLabelText(/^file name/), { target: { value: 'Ada' } })
    fireEvent.change(screen.getByLabelText(/^destination/), { target: { value: 'ada@example.com' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Export/ })) })
    unmount()
    expect(cancel).toHaveBeenCalled()
  })

  it('maps server fieldErrors onto the fields', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: false, fieldErrors: { email: 'Enter a valid email address.' } }), { status: 400 }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('export failed · check destination'))
    expect(screen.getByLabelText(/^destination/)).toHaveAttribute('aria-invalid', 'true')
  })

  it("openExport('strategy','brand-growth-session') preselects Strategy & brand and shows a removable offer chip", async () => {
    const user = userEvent.setup()
    render(<RollCamera />)
    act(() => openExport('strategy', 'brand-growth-session'))
    expect(screen.getByLabelText('Strategy & brand')).toBeChecked()
    expect(screen.getByText('Strategic Brand & Growth Session')).toBeInTheDocument()
    expect(scrollToEl).toHaveBeenCalledWith(document.getElementById('sc-roll'))
    expect(screen.getByLabelText(/^file name/)).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Remove Strategic Brand & Growth Session' }))
    expect(screen.queryByText('Strategic Brand & Growth Session')).not.toBeInTheDocument()
  })

  it('sends the offer in the payload', async () => {
    fetchMock.mockResolvedValue(okResponse())
    const user = userEvent.setup()
    render(<RollCamera />)
    act(() => openExport('strategy', 'production-strategy'))
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ format: 'strategy', offer: 'production-strategy' })
  })

  it('openExport before mount does not throw', () => {
    expect(() => openExport('corex')).not.toThrow()
  })

  it('J/K/L typed into notes stays in the field', async () => {
    const user = userEvent.setup()
    render(<RollCamera />)
    const notes = screen.getByLabelText('notes')
    await user.type(notes, 'jkl JKL')
    expect(notes).toHaveValue('jkl JKL')
  })

  it('without a site key there is no Turnstile widget', () => {
    render(<RollCamera />)
    expect(screen.queryByTestId('turnstile')).not.toBeInTheDocument()
  })

  it('with a site key: a widget error shows export failed and the fallback, and never posts', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site-key')
    const user = userEvent.setup()
    render(<RollCamera />)
    await user.click(screen.getByTestId('turnstile-error'))
    expect(screen.getByRole('status')).toHaveTextContent("export failed · the security check didn't load")
    expect(screen.getByRole('link', { name: 'Email Dwayne directly' })).toBeVisible()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('status')).toHaveTextContent("the security check didn't load")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('with a site key: a widget error followed by a token recovers and posts once with the token', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site-key')
    fetchMock.mockResolvedValue(okResponse())
    const user = userEvent.setup()
    render(<RollCamera />)
    await user.click(screen.getByTestId('turnstile-error'))
    expect(screen.getByRole('status')).toHaveTextContent("security check didn't load")
    await user.click(screen.getByTestId('turnstile'))
    expect(screen.getByRole('status')).toHaveTextContent('output · one email to Dwayne')
    expect(screen.queryByRole('link', { name: 'Email Dwayne directly' })).not.toBeInTheDocument()
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('exported'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).turnstileToken).toBe('tok-123')
  })

  it('with a site key: submit before the token shows verifying and the fallback link, never posts; then sends it with the token, and resets the widget after failure', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site-key')
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: false, error: 'Retry the check.' }), { status: 403 }))
    const user = userEvent.setup()
    render(<RollCamera />)
    await fillValid(user)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('checking you are human')
    expect(screen.getByRole('link', { name: 'Email Dwayne directly' })).toBeVisible()
    await user.click(screen.getByTestId('turnstile'))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Retry the check.'))
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).turnstileToken).toBe('tok-123')
    expect(turnstileReset).toHaveBeenCalled()
  })
})
