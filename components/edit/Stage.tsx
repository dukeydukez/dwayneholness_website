import { KEYNOTE_LINE, TALKS } from '@/lib/edit/stage'
import { Multicam } from './Multicam'
import { BookSpeaker } from './BookSpeaker'
import './stage.css'

export function Stage() {
  return (
    <section className="stage" id="sc-stage" data-clip="Stage">
      <div className="sec-head">
        <span className="tc mono" data-tc-of="sc-stage">
          01:00:00:00
        </span>
        <span className="sec-head__name mono">multicam · 6 angles · for event organizers</span>
      </div>
      <div className="stage__grid">
        <div className="stage__copy">
          <h2 className="stage__title">
            Put him
            <br />
            in the room.
          </h2>
          <p className="stage__lede">
            Keynotes, panels and workshops for founders and the people who back them. Real stories from the edit suite, and systems the audience can use on Monday.
          </p>
          <blockquote className="stage__quote">
            <span className="stage__label mono">keynote line</span>
            {`“${KEYNOTE_LINE}”`}
          </blockquote>
          <ol className="talks" role="list">
            {TALKS.map((t, i) => (
              <li key={t}>
                <span className="mono">m{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <p className="stage__formats mono">keynote 45 to 90 min · panel &amp; moderation · half or full-day workshop</p>
          <BookSpeaker />
        </div>
        <Multicam />
      </div>
    </section>
  )
}
