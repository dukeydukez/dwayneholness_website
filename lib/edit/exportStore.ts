import { useSyncExternalStore } from 'react'
import type { Format, Offer } from '@/lib/enquiry/schema'
import { scrollToEl } from './useScroll'

export interface ExportSelection {
  readonly format: Format
  readonly offer: Offer | undefined
}

const DEFAULT: ExportSelection = { format: 'corex', offer: undefined }

let state: ExportSelection = DEFAULT
const listeners = new Set<() => void>()

function set(next: ExportSelection): void {
  state = next
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const EXPORT_SECTION_ID = 'sc-roll'
export const EXPORT_NAME_ID = 'export-name'

/** Preselect a format (and optional offer), scroll to the Roll section, then focus the name field. */
export function openExport(format: Format, offer?: Offer): void {
  set({ format, offer })
  if (typeof document === 'undefined') return
  const section = document.getElementById(EXPORT_SECTION_ID)
  if (!section) return
  scrollToEl(section)
  document.getElementById(EXPORT_NAME_ID)?.focus({ preventScroll: true })
}

export function setExportFormat(format: Format): void {
  if (format !== state.format) set({ ...state, format })
}

export function clearExportOffer(): void {
  if (state.offer) set({ ...state, offer: undefined })
}

export function resetExport(): void {
  set(DEFAULT)
}

export function useExportSelection(): ExportSelection & {
  setFormat: (f: Format) => void
  clearOffer: () => void
} {
  const sel = useSyncExternalStore(subscribe, () => state, () => DEFAULT)
  return { ...sel, setFormat: setExportFormat, clearOffer: clearExportOffer }
}
