'use client'

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import type { RefObject } from 'react'

/** Public site key, set in Vercel. Read at call time so previews without keys skip the widget. */
export const turnstileSiteKey = (): string => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

interface Props {
  widgetRef: RefObject<TurnstileInstance | null>
  onToken: (token: string | null) => void
  onFailed: () => void
}

/** Cloudflare Turnstile in interaction-only mode: invisible unless Cloudflare wants a click. */
export function TurnstileField({ widgetRef, onToken, onFailed }: Props) {
  const siteKey = turnstileSiteKey()
  if (!siteKey) return null
  return (
    <div className="export__human">
      <Turnstile
        ref={widgetRef}
        siteKey={siteKey}
        options={{ action: 'enquiry', appearance: 'interaction-only', theme: 'dark', size: 'flexible' }}
        onSuccess={(t) => onToken(t)}
        onExpire={() => onToken(null)}
        onError={() => onFailed()}
      />
    </div>
  )
}
