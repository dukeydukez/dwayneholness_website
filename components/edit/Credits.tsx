import { BOOK_CALL_URL } from '@/lib/edit/nav'
import './shell.css'

const ROWS: ReadonlyArray<readonly [string, string]> = [
  ['directed by', 'Dwayne Holness'],
  ['studio', 'Corex Creative'],
  ['clients since 2012', '150+'],
  ['creatives paid or employed', '380+'],
  ['past clients', 'TD, Rogers, MLSE, CSA Group, Canadian Tire, RBC, BMO, LCBO, City of Toronto, Mount Sinai, CBC'],
  ['stills photography', 'GODfidence Conference 2026: @stan_bravo'],
]

export function Credits() {
  return (
    <footer className="credits" id="credits">
      <dl className="credits__list">
        {ROWS.map(([k, v]) => (
          <div key={k}>
            <dt className="mono">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt className="mono">book a call</dt>
          <dd>
            <a href={BOOK_CALL_URL} target="_blank" rel="noopener noreferrer" data-cursor="book">Pick a time</a>
          </dd>
        </div>
      </dl>
      <p className="credits__end mono">fade out. © 2026 Dwayne Holness</p>
    </footer>
  )
}
