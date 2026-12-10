import Image from 'next/image'
import { HeroBin } from './HeroBin'
import { HeroMotion } from './HeroMotion'
import './edit.css'

const HERO_SRC = '/images/edit/stage/godfidence-DSC03413.jpg'
const HERO_ALT = 'Dwayne Holness on a panel at the GODfidence Conference 2026, seen from the audience'

export function Hero() {
  return (
    <section className="hero" id="sc-hero" data-clip="Title" aria-label="Dwayne Holness">
      <HeroMotion />
      <div className="hero__stage">
        <div className="hero__frame weave">
          <div className="hero__light" aria-hidden="true" />
          <h1 className="hero__name" aria-label="Dwayne Holness">
            <span className="hero__name-line">Dwayne</span>
            <span className="hero__name-line">Holness</span>
          </h1>
          <Image
            className="hero__ambient"
            src={HERO_SRC}
            alt=""
            aria-hidden="true"
            fill
            sizes="40vw"
            quality={40}
          />
          <div className="hero__pgm">
            <figure className="hero__monitor">
              <Image
                className="hero__cam"
                src={HERO_SRC}
                alt={HERO_ALT}
                fill
                priority
                sizes="(max-width: 760px) 100vw, 45vw"
                style={{ objectPosition: '50% 22%' }}
              />
              <span className="hero__tag mono">
                <i className="rec-dot" />
                pgm
              </span>
              <figcaption className="hero__cap mono">a001 · GODfidence Conference 2026</figcaption>
            </figure>
          </div>
          <div className="hero__lower">
            <p className="hero__role mono">founder &amp; creative director, corex creative</p>
            <p className="hero__line">I make films about people building something meant to outlast them.</p>
          </div>
          <div className="hero__guides" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>

        <div className="lb lb--top hero__bar-top">
          <span className="mono hero__slate">sc 01 · tk 07 · 2.39:1 · 23.976</span>
        </div>

        <div className="lb lb--bot hero__bar-bot">
          <p className="bin__label mono">bin · start here</p>
          <HeroBin />
        </div>
      </div>
    </section>
  )
}
