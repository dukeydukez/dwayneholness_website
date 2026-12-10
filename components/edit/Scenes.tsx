import { SCENES } from '@/lib/edit/scenes'
import { SceneMedia } from './SceneMedia'
import './scenes.css'

export function Scenes() {
  return (
    <section className="scenes" id="sc-scenes" data-clip="Scenes">
      <div className="sec-head">
        <span className="tc mono" data-tc-of="sc-scenes">
          01:00:00:00
        </span>
        <span className="sec-head__name mono">selected work · 4 scenes</span>
      </div>
      <h2 className="scenes__title">
        Four scenes.
        <br />
        <span className="dim">CSA Group, 7 years. Canadian Tire, 5.</span>
      </h2>
      {SCENES.map((s) => (
        <article className={`scene scene--${s.layout}${s.layout === 'last' ? ' scene--left' : ''}`} key={s.key}>
          <SceneMedia scene={s} />
          <div className="scene__copy">
            <p className="scene__client mono">{s.client}</p>
            <h3 className="swap">
              <span className="swap__a">{s.title}</span>
              <span className="swap__b" aria-hidden="true">
                {s.title}
              </span>
              <i className="swap__line" aria-hidden="true" />
            </h3>
            <p className="scene__log">{s.log}</p>
            <p className="scene__stat">
              <b>{s.statNum}</b>
              <span>{s.statText}</span>
            </p>
          </div>
        </article>
      ))}
    </section>
  )
}
