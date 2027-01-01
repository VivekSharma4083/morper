import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRightLeft, Check, Drama, Rewind, SlidersHorizontal } from 'lucide-react'
import { cover, scene, isSeries, type Movie, type Mode } from './catalog'
import { Sparks, PaperEdge } from './Spotlight'

type BannerProps = {
  film: Movie
  mode: Mode
  bookmark: ReactNode
  back: () => void
  switchMode: (mode: Mode) => void
  episodeLabel?: string
}

export function GuideBanner({ film, mode, bookmark, back, switchMode, episodeLabel }: BannerProps) {
  const [missing, setMissing] = useState(false)
  const larp = mode === 'larp'
  const target = larp ? 'Catch-up' : 'LARP'
  const art = scene(film)
  const portrait = art === cover(film)
  const long = film.title.length
  const titleSize = long > 36 ? 'epic' : long > 22 ? 'long' : long > 14 ? 'medium' : ''
  const Icon = larp ? Drama : Rewind
  return (
    <div className={'guideBanner scene-' + film.id + (portrait ? ' portrait' : '')}>
      <div className="guideArt" aria-hidden="true">
        {!missing && <img src={art} alt="" onError={() => setMissing(true)} />}
      </div>
      <Sparks />
      <div className="reader">
        <div className="guideTools">
          <button className="back" onClick={back}>
            <ArrowLeft /> {isSeries(film) ? 'Web Series' : 'Discover'}
          </button>
          {bookmark}
        </div>
        <div className="guideTitle">
          <div className="modeScript">
            <Icon /> {larp ? 'LARP Mode' : 'Catch-up Mode'}
            <svg className="scrawl" aria-hidden="true" viewBox="0 0 280 24" preserveAspectRatio="none">
              <path pathLength="1" d="M3 15 Q110 -2 277 8 Q146 9 80 21" />
            </svg>
          </div>
          <h1 className={titleSize}>{film.title}</h1>
          <p>
            {'description' in film
              ? film.description
              : [film.year, film.genre, film.time].join('   ·   ')}
            {episodeLabel}
          </p>
        </div>
        {portrait && !missing && (
          <div className="pinnedPoster" aria-hidden="true">
            <img src={art} alt="" />
          </div>
        )}
        <button
          className="modeStamp"
          title={'Switch to ' + target + ' Mode'}
          aria-label={'Change guide to ' + target + ' Mode'}
          onClick={() => switchMode(larp ? 'catch' : 'larp')}
        >
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="57" fill="var(--secondaryInk)" stroke="#fff9eb" strokeWidth="5" />
            <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" />
            <g className="stampType">
              <path id="switchRing" d="M60 17 A43 43 0 1 1 59.99 17" fill="none" stroke="none" />
              <text fill="currentColor" dy="4">
                <textPath href="#switchRing" textLength="270">
                  SWITCH MODE ✦ SWITCH MODE ✦{' '}
                </textPath>
              </text>
            </g>
            <circle cx="60" cy="60" r="33" stroke="currentColor" fill="none" strokeWidth="2" />
          </svg>
          <ArrowRightLeft />
          <svg className="scribble" viewBox="0 0 56 60" aria-hidden="true" fill="currentColor">
            <path d="M43 37 4 21Q-3 13 7 13L46 33Zm0-11L24 4Q25-2 31 1L47 24ZM44 49 11 55Q2 52 9 47L42 45Z" />
          </svg>
        </button>
      </div>
      <PaperEdge />
    </div>
  )
}

export const depths = ['Quick', 'Standard', 'Deep dive']

// Each depth has its own die-cut illustration and movement.
function Doodle({ index }: { index: number }) {
  return (
    <svg
      className="doodle"
      viewBox="0 0 100 100"
      aria-hidden="true"
      stroke="#121214"
      strokeWidth="3.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {index === 0 ? (
        <>
          <path
            d="M42 8 81 4 57 38 85 35 24 95 40 52 14 58Z"
            fill="#ff865e"
            transform="translate(3 2)"
          />
          <path d="M42 8 81 4 57 38 85 35 24 95 40 52 14 58Z" fill="#ffdf4d" />
          <path d="M47 15 31 41" stroke="white" strokeWidth="5" />
          <path d="m18 26 7 6m-17 1 11 7m58 29 9 3m-17 4 4 7" stroke="currentColor" strokeWidth="4" />
        </>
      ) : index === 1 ? (
        <>
          <path
            d="M20 49 Q4 47 13 33 Q5 19 23 20 Q22 4 39 10 Q51 -3 60 10 Q80 1 78 23 Q96 25 86 38 Q91 52 70 54Z"
            fill="#ffe581"
          />
          <path
            fill="#fff9e6"
            d="M18 39 Q16 28 29 31 Q32 18 42 24 Q53 13 59 28 Q68 22 71 34 Q81 30 84 43 L26 53Z"
          />
          <path d="M15 41 86 37 76 90 26 93Z" fill="#ff805f" />
          <path fill="#fffbe9" d="m29 41 7 51 10 -1 -2 -51Zm28 0 -1 50 10 -1 6 -51Z" strokeWidth="2" />
          <ellipse cx="51" cy="64" rx="23" ry="17" fill="#fff8e7" />
          <path d="m43 60 1 3m13-4v3m-16 5q10 10 19-2" fill="none" />
          <path d="M16 11 9 5m72 8 8-8m-3 13 9-2" stroke="currentColor" />
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="34" fill="#b69afa" />
          <path d="M25 41q7-15 20-17" fill="none" stroke="white" strokeWidth="4.5" />
          <path d="M16 47C-46 84 72 77 95 41Q102 26 80 31L82 36C120 37 -13 83 16 53Z" fill="#ffce61" />
          <path d="M72 7 76 18 88 22 76 26 72 38 68 26 57 22 68 18Z" fill="#fffdf3" />
          <path d="M17 66 20 74 29 77 20 80 17 90 14 80 5 77 14 74Z" fill="#d0ff3b" />
          <circle cx="87" cy="78" r="5" fill="#fffdf3" />
        </>
      )}
    </svg>
  )
}

export function DepthPicker({
  value,
  change,
  choices,
}: {
  value: number
  change: (value: number) => void
  choices: string[]
}) {
  return (
    <>
      <h2 className="depthTitle">
        <SlidersHorizontal />
        Briefing depth
      </h2>
      <div className="depths">
        {depths.map((d, i) => (
          <button className="depth" key={d} aria-pressed={value === i} onClick={() => change(i)}>
            <span className="depthMark" aria-hidden="true">
              {value === i && <Check />}
            </span>
            <Doodle index={i} />
            <strong>{d}</strong>
            <small>{choices[i]}</small>
          </button>
        ))}
      </div>
    </>
  )
}
