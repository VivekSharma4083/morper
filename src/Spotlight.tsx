import { useEffect, useRef, type ReactNode, type CSSProperties, type PointerEvent } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { featured, scene } from './catalog'

// Make the film title part of the artwork. The heading retains the exact
// title for AT and the generic lockup works for additional spotlight films.
const lettering: Record<string, string[]> = {
  dune2: ['Dune', 'Part Two'],
  endgame: ['Avengers', 'Endgame'],
  across: ['Spider-Man', 'Across the Spider-Verse'],
  interstellar: ['Interstellar'],
  dark: ['The Dark', 'Knight'],
}
function Title({ id, title }: { id: string; title: string }) {
  const [name, subtitle] = lettering[id] ?? [title]
  return (
    <h1 className={'filmType type-' + id} aria-label={title}>
      <span className="print">{name}</span>
      {subtitle && (
        <span className="marker">
          {subtitle}
          <svg viewBox="0 0 280 31" preserveAspectRatio="none" aria-hidden="true">
            <path pathLength="1" d="M5 21Q65 6 205 7L273 11Q153 7 72 26" />
          </svg>
        </span>
      )}
    </h1>
  )
}

function Surprise({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="surprise"
      onClick={onClick}
      aria-label="Surprise me"
      title="Pick a random movie or series"
    >
      <svg className="stamp" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="57" fill="#bca3ff" stroke="#fff9eb" strokeWidth="5" />
        <circle cx="60" cy="60" r="52" stroke="currentColor" fill="none" />
        <g className="stampType">
          <path id="ringText" fill="none" stroke="none" d="M60 17 A43 43 0 1 1 59.99 17" />
          <text fill="currentColor" dy="4">
            <textPath href="#ringText" textLength="270">
              SURPRISE ME ✦ SURPRISE ME ✦{' '}
            </textPath>
          </text>
        </g>
        <g className="face" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="5.5">
          <circle cx="60" cy="60" r="33" strokeWidth="2.2" />
          <path d="m41 44 11 11m0-11L41 55m26-11 11 11m0-11L67 55" />
          <path d="M41 66C48 88 73 87 80 65" />
          <path d="m38 67 6-2m33-1 6 2" strokeWidth="3" />
        </g>
      </svg>
      <svg className="kicks" viewBox="0 0 56 60" aria-hidden="true" fill="currentColor">
        <path d="M43 37 4 21Q-3 13 7 13L46 33Zm0-11L24 4Q25-2 31 1L47 24ZM44 49 11 55Q2 52 9 47L42 45Z" />
      </svg>
    </button>
  )
}

// Seeded shapes keep the rough paper edge and ambient sparks stable during
// re-renders. All decorative motion is CSS driven and independently pausable.
const random = (i: number) => (((Math.sin(i * 233.41) * 394.4) % 1) + 1) % 1
const tear = Array.from(
  { length: 441 },
  (_, i) =>
    ' ' +
    i * 4 +
    ',' +
    Math.round(
      14 + Math.sin(i / 14) * 3 + Math.cos(i / 7) * 2 + random(i) * 7 + random(Math.floor(i / 5)) * 5,
    ),
).join('')
const motes = Array.from(
  { length: 33 },
  (_, i) =>
    ({
      left: random(i + 2) * 69 + 30 + '%',
      bottom: random(i + 66) * 66 + '%',
      animationDuration: 4 + random(i + 24) * 7 + 's',
      animationDelay: -random(i + 3) * 10 + 's',
      '--drift': random(i + 4) * 85 - 18 + 'px',
    }) as CSSProperties,
)

export function Sparks() {
  return (
    <div className="dust" aria-hidden="true">
      {motes.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  )
}
export function PaperEdge() {
  return (
    <svg className="paperEdge" aria-hidden="true" viewBox="0 0 1760 42" preserveAspectRatio="none">
      <polygon points={'0,43' + tear + ' 1760,43'} fill="var(--bg)" />
    </svg>
  )
}

type Props = {
  index: number
  change: (n: number) => void
  meta: ReactNode
  actions: ReactNode
  surprise: () => void
}
export function Spotlight({ index, change, meta, actions, surprise }: Props) {
  const film = featured[index]
  const origin = useRef<{ x: number; y: number } | null>(null)
  const next = (dir: number) => change((index + dir + featured.length) % featured.length)
  function swipe(e: PointerEvent<HTMLElement>) {
    const point = origin.current
    origin.current = null
    if (!point) return
    const dx = e.clientX - point.x
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(e.clientY - point.y) * 1.6) next(dx < 0 ? 1 : -1)
  }
  return (
    <section
      className={'hero scene-' + film.id}
      aria-label="Movie spotlight"
      aria-roledescription="carousel"
      onPointerDown={(e) => {
        if (e.pointerType === 'touch' && !(e.target as Element).closest('button'))
          origin.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={swipe}
      onPointerCancel={() => (origin.current = null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          next(e.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
    >
      <div className="cinema" key={film.id}>
        <div className="backdrop" style={{ backgroundImage: 'url(' + scene(film) + ')' }} />
        <Sparks />
      </div>
      <div className="wrap stage">
        <div className="copy">
          <div className="eyebrow">
            <svg aria-hidden="true" viewBox="0 0 28 28" fill="currentColor">
              <path d="M13 0h3l1 9 8-6 2 3-7 7 9 1-1 4-9-1 5 8-3 1-6-7-3 9-3-1 1-9-9 4-1-3 8-5-8-4 1-3 10 2L7 1l3-1 4 8Z" />
            </svg>
            Spotlight
          </div>
          <div key={film.id} className="spotlightText" aria-live="polite" aria-atomic="true">
            <Title id={film.id} title={film.title} />
            {meta}
            <p>{film.intro}</p>
          </div>
          {actions}
        </div>
        <Surprise onClick={surprise} />
        <div className="controls">
          <div className="dots">
            {featured.map((item, i) => (
              <button
                aria-label={'Show ' + item.title}
                key={item.id}
                aria-pressed={i === index}
                className={i === index ? 'selected' : ''}
                onClick={() => change(i)}
              />
            ))}
          </div>
          <div className="arrows">
            <span className="frameCount" aria-hidden="true">
              <b>{String(index + 1).padStart(2, '0')}</b> / {String(featured.length).padStart(2, '0')}
            </span>
            <button className="round" aria-label="Previous movie" onClick={() => next(-1)}>
              <ArrowLeft />
            </button>
            <button className="round" aria-label="Next movie" onClick={() => next(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <PaperEdge />
    </section>
  )
}

// A single listener handles any number of posters and route changes. No
// animation loop runs when the pointer rests or the window is off-screen.
export function useEffects(enabled: boolean) {
  useEffect(() => {
    const pointer = matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let active: HTMLElement | null = null
    let frame = 0
    function reset() {
      cancelAnimationFrame(frame)
      if (active) {
        for (const name of ['--dx', '--dy', '--px', '--py']) active.style.removeProperty(name)
        active = null
      }
    }
    function move(event: globalThis.PointerEvent) {
      if (!enabled || reduced.matches || !pointer.matches || event.pointerType === 'touch') return
      const element = (event.target as HTMLElement).closest<HTMLElement>(
        '.hero,.guideBanner,.depth,.cards article,.groups button',
      )
      if (element !== active) reset()
      if (!element) return
      active = element
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = element.getBoundingClientRect()
        const x = (event.clientX - box.left) / box.width,
          y = (event.clientY - box.top) / box.height
        element.style.setProperty('--dx', (x - 0.5).toFixed(3))
        element.style.setProperty('--dy', (y - 0.5).toFixed(3))
        element.style.setProperty('--px', (x * 100).toFixed(1) + '%')
        element.style.setProperty('--py', (y * 100).toFixed(1) + '%')
      })
    }
    function burst(e: MouseEvent) {
      if (!enabled || reduced.matches) return
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        '.save,.surprise,.primary,.chip,.depth,.modeStamp',
      )
      if (!target) return
      const box = target.getBoundingClientRect()
      const x = e.detail ? e.clientX : box.left + box.width / 2
      const y = e.detail ? e.clientY : box.top + box.height / 2
      for (let i = 0; i < 12; i++) {
        const particle = document.createElement('i')
        particle.className = 'popPiece'
        particle.setAttribute('aria-hidden', 'true')
        particle.style.left = x + 'px'
        particle.style.top = y + 'px'
        particle.style.background = ['#d1ff3f', '#bc9fff', '#fff5dd'][i % 3]
        const angle = (i * Math.PI) / 6 + Math.random() * 0.3
        const r = 30 + Math.random() * 55
        ;(target.closest('dialog') ?? document.body).append(particle)
        const animation = particle.animate(
          [
            { transform: 'scale(.3)', opacity: 1 },
            { opacity: 0.9, offset: 0.48 },
            {
              transform:
                'translate(' +
                Math.cos(angle) * r +
                'px,' +
                Math.sin(angle) * r +
                'px) rotate(' +
                angle * 90 +
                'deg) scale(1.1)',
              opacity: 0,
            },
          ],
          { duration: 440 + Math.random() * 200, easing: 'cubic-bezier(.12,.7,.33,1)' },
        )
        animation.onfinish = animation.oncancel = () => particle.remove()
      }
    }
    document.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', reset)
    document.addEventListener('click', burst, true)
    reduced.addEventListener('change', reset)
    return () => {
      reset()
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', reset)
      document.removeEventListener('click', burst, true)
      reduced.removeEventListener('change', reset)
    }
  }, [enabled])
}
