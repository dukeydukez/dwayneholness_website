'use client'

import './scenes.css'
import './theedit.css'
import { useRef } from 'react'
import { useMeasure } from '@/lib/edit/useScroll'
import { openExport } from '@/lib/edit/exportStore'
import { OFFER_LABEL, type Format, type Offer } from '@/lib/enquiry/schema'

const PORTRAIT = '/images/edit/cutouts/DH1.webp'

interface Row {
  no: string
  tc: string
  desc: string
  go: string
  format: Format
  offer: Offer
}

const ROWS: readonly Row[] = [
  {
    no: '001',
    tc: '00:00:00:00 01:00:00:00',
    desc: 'A 60-minute video session. You leave with session notes, three action items and one follow-up email seven days later.',
    go: 'request a quote',
    format: 'strategy',
    offer: 'creative-strategy-session',
  },
  {
    no: '002',
    tc: '--:--:--:-- --:--:--:--',
    desc: 'An executive strategy intensive. A positioning and messaging framework, and a prioritized 90-day roadmap.',
    go: 'request a quote',
    format: 'strategy',
    offer: 'brand-growth-session',
  },
  {
    no: '003',
    tc: '--:--:--:-- --:--:--:--',
    desc: 'Full-scale cinematic production, multi-platform content systems and ongoing creative direction with Corex.',
    go: 'start the conversation',
    format: 'corex',
    offer: 'production-strategy',
  },
]

/** SC 06: strategy offers laid out as an edit decision list. Each row opens the Roll form preselected. */
export function TheEdit() {
  const portrait = useRef<HTMLElement>(null)
  useMeasure(() => {
    const p = portrait.current
    if (p) p.style.setProperty('--gw', `${p.offsetWidth}px`)
  })
  return (
    <section className="edit" id="sc-edit" data-clip="The Edit">
      <div className="sec-head">
        <span className="tc mono" data-tc-of="sc-edit">01:00:00:00</span>
        <span className="sec-head__name mono">strategy &amp; brand · for entrepreneurs</span>
      </div>
      <div className="edit__grid">
        <div className="edit__intro">
          <h2 className="edit__title">
            Your brand has footage. <span className="dim">It needs an edit.</span>
          </h2>
          <p className="edit__lede">
            You have traction and no media system. We find the story, cut what&apos;s noise, and leave you with positioning you can say out loud and a plan you can run.
          </p>
        </div>
        <figure ref={portrait} className="edit__portrait grade grade--still" data-cursor="grade" tabIndex={0}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="grade__log" src={PORTRAIT} alt="Dwayne Holness, hand on chin, thinking" width={1200} height={1500} loading="lazy" decoding="async" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="grade__rec" src={PORTRAIT} alt="" aria-hidden="true" width={1200} height={1500} loading="lazy" decoding="async" />
          <i className="grade__line" aria-hidden="true" />
        </figure>
      </div>

      <div className="edl mono" role="group" aria-label="Edit decision list of strategy offers">
        <div className="edl__head">
          <span>title: dh_strategy.edl</span>
          <span>fcm: non-drop frame</span>
        </div>
        {ROWS.map((r) => (
          <button
            key={r.no}
            type="button"
            className="edl__row"
            data-cursor="book"
            onClick={() => openExport(r.format, r.offer)}
          >
            <span className="edl__no">{r.no}</span>
            <span className="edl__src">ax v c</span>
            <span className="edl__tc">{r.tc}</span>
            <span className="edl__body">
              <b className="edl__name">{OFFER_LABEL[r.offer]}</b>
              <span className="edl__desc">{r.desc}</span>
            </span>
            <span className="edl__go">{r.go}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
