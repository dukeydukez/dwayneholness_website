import { ExportDialog } from './ExportDialog'
import './roll.css'

export const EMAIL = 'dwayne@corexcreative.com'

export function RollCamera() {
  return (
    <section className="roll" id="sc-roll" data-clip="Roll">
      <div className="roll__inner">
        <span className="tc mono" data-tc-of="sc-roll">01:00:00:00</span>
        <h2 className="roll__title">
          <i className="rec-dot rec-dot--big" aria-hidden="true" />
          Roll camera.
        </h2>
        <p className="roll__lede">Set the format, hit export. I&apos;ll take it from there.</p>
        <ExportDialog />
        <a className="roll__mail" href={`mailto:${EMAIL}`} data-cursor="book">{EMAIL}</a>
      </div>
    </section>
  )
}
