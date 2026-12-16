'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { TurnstileInstance } from '@marsidev/react-turnstile'
import posthog from 'posthog-js'
import {
  EnquirySchema, FORMATS, FORMAT_LABEL, OFFER_LABEL, WHEN_OPTIONS, fieldErrors,
  type Enquiry, type EnquiryFieldErrors,
} from '@/lib/enquiry/schema'
import { EXPORT_NAME_ID, useExportSelection } from '@/lib/edit/exportStore'
import { TurnstileField, turnstileSiteKey } from './TurnstileField'

const EMAIL = 'dwayne@corexcreative.com'
const FALLBACK = `Something went wrong sending that. Please email ${EMAIL}.`
const IDLE_STATUS = 'output · one email to Dwayne'
const MIN_FILL_MS = 1200
const DONE_RESET_MS = 4000
const HOLD_FILL = 0.9
const NO_CHECK_STATUS = "export failed · the security check didn't load"

type Phase = 'idle' | 'sending' | 'done'

const FIELD_LABEL: Record<keyof Enquiry, string> = {
  format: 'format', offer: 'format', name: 'file name', org: 'source', email: 'destination',
  when: 'timeline', notes: 'notes', turnstileToken: 'destination', startedAt: 'destination',
}
const FOCUS_ORDER: ReadonlyArray<keyof Enquiry> = ['name', 'org', 'email', 'notes']
const FIELD_ID: Partial<Record<keyof Enquiry, string>> = {
  name: EXPORT_NAME_ID, org: 'export-org', email: 'export-email', notes: 'export-notes',
}

const prefersReduced = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

function failedLabels(errors: EnquiryFieldErrors): string {
  const labels: string[] = []
  for (const key of Object.keys(errors) as Array<keyof Enquiry>) {
    const l = FIELD_LABEL[key]
    if (!labels.includes(l)) labels.push(l)
  }
  return labels.join(' and ')
}

function track(format: Enquiry['format']): void {
  try {
    posthog.capture('export_sent', { format })
  } catch {
    /* analytics must never break the form */
  }
}

async function postEnquiry(payload: Enquiry): Promise<{ ok: true } | { ok: false; error: string; fieldErrors?: EnquiryFieldErrors }> {
  try {
    const res = await fetch('/api/enquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = (await res.json().catch(() => null)) as
      | { ok?: boolean; error?: string; fieldErrors?: EnquiryFieldErrors }
      | null
    if (res.ok && json?.ok) return { ok: true }
    return { ok: false, error: json?.error || FALLBACK, fieldErrors: json?.fieldErrors }
  } catch {
    return { ok: false, error: FALLBACK }
  }
}

export function ExportDialog() {
  const { format, offer, setFormat, clearOffer } = useExportSelection()
  const formRef = useRef<HTMLFormElement>(null)
  const goRef = useRef<HTMLButtonElement>(null)
  const busy = useRef(false)
  const startedAt = useRef<number | null>(null)
  const turnstile = useRef<TurnstileInstance | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [status, setStatus] = useState(IDLE_STATUS)
  const [bad, setBad] = useState(false)
  const [errors, setErrors] = useState<EnquiryFieldErrors>({})
  const [failed, setFailed] = useState(false)
  const [widgetFailed, setWidgetFailed] = useState(false)
  const stopFillRef = useRef<() => void>(() => {})
  useEffect(() => () => stopFillRef.current(), [])

  const touch = useCallback(() => {
    if (startedAt.current === null) startedAt.current = Date.now()
  }, [])
  useEffect(() => {
    touch()
  }, [touch])

  useEffect(() => {
    if (phase !== 'done') return
    const t = setTimeout(() => {
      setPhase('idle')
      setStatus(IDLE_STATUS)
      goRef.current?.style.setProperty('--p', '0')
    }, DONE_RESET_MS)
    return () => clearTimeout(t)
  }, [phase])

  const onToken = (t: string | null): void => {
    setToken(t)
    if (!t) return
    setWidgetFailed(false)
    // Only clear the widget/verifying messages, never an unrelated server error.
    if (status === NO_CHECK_STATUS || status.startsWith('verifying')) {
      setFailed(false)
      setBad(false)
      setStatus(IDLE_STATUS)
    }
  }

  const setFill = (p: number): void => {
    goRef.current?.style.setProperty('--p', String(p))
  }

  const runFill = (): (() => void) => {
    if (prefersReduced()) {
      setFill(1)
      return () => {}
    }
    const t0 = performance.now()
    let raf = 0
    let last = -1
    // Hold below 100% until the response lands, so a slow API never shows a finished bar.
    const step = (now: number): void => {
      const p = Math.min(HOLD_FILL, (now - t0) / MIN_FILL_MS)
      setFill(p)
      const pct = Math.round(p * 100)
      if (pct !== last) {
        last = pct
        setStatus(`encoding · ${pct}%`)
      }
      if (p < HOLD_FILL) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }

  const fail = (message: string, fe: EnquiryFieldErrors = {}): void => {
    busy.current = false
    setPhase('idle')
    setFill(0)
    setErrors(fe)
    setBad(true)
    setStatus(message)
    setFailed(true)
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (busy.current) return
    const data = new FormData(e.currentTarget)
    const text = (k: string): string => String(data.get(k) ?? '').trim()
    const payload = {
      format,
      offer,
      name: text('name'),
      org: text('org') || undefined,
      email: text('email'),
      when: text('when'),
      notes: text('notes') || undefined,
      turnstileToken: token ?? undefined,
      startedAt: startedAt.current ?? Date.now(),
    }
    const check = EnquirySchema.safeParse(payload)
    if (!check.success) {
      const fe = fieldErrors(check.error)
      setErrors(fe)
      setBad(true)
      setFailed(false)
      setStatus(`export failed · check ${failedLabels(fe)}`)
      const first = FOCUS_ORDER.find((k) => fe[k])
      const id = first ? FIELD_ID[first] : undefined
      if (id) document.getElementById(id)?.focus()
      return
    }
    if (turnstileSiteKey() && widgetFailed) {
      setErrors({})
      setBad(true)
      setFailed(true)
      setStatus(NO_CHECK_STATUS)
      return
    }
    if (turnstileSiteKey() && !token) {
      setErrors({})
      setBad(false)
      setFailed(true)
      setStatus('verifying · checking you are human, then hit export again')
      return
    }
    busy.current = true
    setErrors({})
    setBad(false)
    setFailed(false)
    setPhase('sending')
    setStatus('encoding · 0%')
    const stopFill = runFill()
    stopFillRef.current = stopFill
    const minFill = prefersReduced() ? Promise.resolve() : wait(MIN_FILL_MS)
    const result = await postEnquiry(check.data)
    if (!result.ok) {
      stopFill()
      turnstile.current?.reset()
      setToken(null)
      const label = result.fieldErrors ? failedLabels(result.fieldErrors) : ''
      fail(`export failed · ${label ? `check ${label}` : result.error}`, result.fieldErrors)
      return
    }
    await minFill
    stopFill()
    setFill(1)
    track(check.data.format)
    turnstile.current?.reset()
    setToken(null)
    formRef.current?.reset()
    clearOffer()
    busy.current = false
    setPhase('done')
    setStatus('exported · on its way to Dwayne')
  }

  const fieldProps = (key: keyof Enquiry): { 'aria-invalid'?: true; 'aria-describedby'?: string; className: string } => ({
    className: `field${errors[key] ? ' is-bad' : ''}`,
    ...(errors[key] ? { 'aria-invalid': true as const, 'aria-describedby': `err-${key}` } : {}),
  })
  const err = (key: keyof Enquiry) =>
    errors[key] ? <span className="export__err" id={`err-${key}`}>{errors[key]}</span> : null

  const label = phase === 'sending' ? 'Rendering' : phase === 'done' ? 'Exported' : 'Export'

  return (
    <form ref={formRef} className="export" noValidate aria-labelledby="export-title" onSubmit={onSubmit} onFocusCapture={touch}>
      <header className="export__bar">
        <h3 id="export-title" className="mono">export settings</h3>
        <span className="mono">sequence · dh_home_v27</span>
      </header>
      <div className="export__body">
        <fieldset className="export__row">
          <legend className="export__label mono">format</legend>
          <div className="seg">
            {FORMATS.map((f) => (
              <label key={f}>
                <input type="radio" name="format" value={f} checked={format === f} onChange={() => setFormat(f)} />
                <span>{FORMAT_LABEL[f]}</span>
              </label>
            ))}
          </div>
          {offer && (
            <div className="export__chip">
              <span>{OFFER_LABEL[offer]}</span>
              <button type="button" aria-label={`Remove ${OFFER_LABEL[offer]}`} onClick={clearOffer}>
                <span aria-hidden="true">×</span>
              </button>
            </div>
          )}
        </fieldset>
        <div className="export__row">
          <label className="export__label mono" htmlFor={EXPORT_NAME_ID}>file name <span className="sr-only">(your name)</span></label>
          <div className="export__cell">
            <input id={EXPORT_NAME_ID} name="name" autoComplete="name" placeholder="Your name" required {...fieldProps('name')} />
            {err('name')}
          </div>
        </div>
        <div className="export__row">
          <label className="export__label mono" htmlFor="export-org">source <span className="sr-only">(company or organization)</span></label>
          <div className="export__cell">
            <input id="export-org" name="org" autoComplete="organization" placeholder="Company, family or event" {...fieldProps('org')} />
            {err('org')}
          </div>
        </div>
        <div className="export__row">
          <label className="export__label mono" htmlFor="export-email">destination <span className="sr-only">(your email)</span></label>
          <div className="export__cell">
            <input id="export-email" type="email" name="email" autoComplete="email" placeholder="you@company.com" required {...fieldProps('email')} />
            {err('email')}
          </div>
        </div>
        <fieldset className="export__row">
          <legend className="export__label mono">timeline</legend>
          <div className="seg">
            {WHEN_OPTIONS.map((w, i) => (
              <label key={w}>
                <input type="radio" name="when" value={w} defaultChecked={i === 0} />
                <span>{w}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="export__row export__row--top">
          <label className="export__label mono" htmlFor="export-notes">notes</label>
          <div className="export__cell">
            <textarea id="export-notes" name="notes" rows={3} data-lenis-prevent placeholder="What are you building? For events, add the date and the room size." {...fieldProps('notes')} />
            {err('notes')}
          </div>
        </div>
      </div>
      <TurnstileField
        widgetRef={turnstile}
        onToken={onToken}
        onFailed={() => {
          setToken(null)
          setWidgetFailed(true)
          setBad(true)
          setFailed(true)
          setStatus(NO_CHECK_STATUS)
        }}
      />
      <footer className="export__foot">
        <div className="export__msg">
          <p className={`export__status mono${bad ? ' is-bad' : ''}`} role="status" aria-live="polite">{status}</p>
          {failed && <a className="export__fallback" href={`mailto:${EMAIL}`}>Email Dwayne directly</a>}
        </div>
        <button ref={goRef} className="export__go" type="submit" disabled={phase !== 'idle'} data-cursor="book">
          <span className="export__fill" aria-hidden="true" />
          <span className="export__txt">{label}</span>
        </button>
      </footer>
    </form>
  )
}
