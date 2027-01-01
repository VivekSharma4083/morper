import { useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Heart,
  Network,
  Orbit,
  RotateCcw,
  Shield,
  Swords,
  Users,
} from 'lucide-react'
import { Portrait } from './Portrait'
import type { Kind, Relationship } from './relationships'
import './characters.css'

const kinds = {
  Allies: { icon: Shield, color: '#cefa50' },
  Conflict: { icon: Swords, color: '#ff906f' },
  Family: { icon: Users, color: '#bca4ff' },
  Love: { icon: Heart, color: '#ff8ec0' },
  Context: { icon: Orbit, color: '#72d9ff' },
}
const ink = (kind: Kind) => ({ '--thread': kinds[kind].color }) as CSSProperties
const other = (link: Relationship, name: string) => (link.a === name ? link.b : link.a)
const touches = (link: Relationship, name: string) => link.a === name || link.b === name

// The bounds leave room for captions and touch targets on a narrow phone.
// A node can have more neighbors than fit. Cycling the links pages the ring.
const positions = [
  [[50, 46]],
  [
    [25, 46],
    [75, 46],
  ],
  [
    [50, 46],
    [17, 24],
    [83, 69],
  ],
  [
    [50, 46],
    [20, 18],
    [80, 18],
    [50, 78],
  ],
  [
    [50, 46],
    [20, 18],
    [80, 18],
    [80, 75],
    [20, 75],
  ],
  [
    [50, 46],
    [28, 15],
    [72, 15],
    [85, 54],
    [50, 78],
    [15, 54],
  ],
  [
    [50, 46],
    [28, 15],
    [72, 15],
    [85, 46],
    [72, 77],
    [28, 77],
    [15, 46],
  ],
]

type Props = { links: Relationship[]; filmId?: string }
export function CharacterGraph({ links, filmId }: Props) {
  const [focus, setFocus] = useState('')
  const [partner, setPartner] = useState('')
  const names = [...new Set(links.flatMap((e) => [e.a, e.b]))]
  if (!links.length) return null
  const center = names.includes(focus) ? focus : links[0].a
  const direct = links.filter((e) => touches(e, center))
  const selected = direct.find((e) => touches(e, partner)) ?? direct[0]
  const index = direct.indexOf(selected)
  const second = other(selected, center)
  const start = Math.floor(index / 6) * 6
  const visible = [center, ...direct.slice(start, start + 6).map((e) => other(e, center))]
  // Show a second degree when the focus has few ties. Each extra character
  // has a visible edge to someone already on screen.
  for (let i = 1; i < visible.length && visible.length < 7; i++) {
    for (const link of links) {
      if (!touches(link, visible[i])) continue
      const neighbor = other(link, visible[i])
      if (!visible.includes(neighbor) && !direct.some((e) => touches(e, neighbor)))
        visible.push(neighbor)
      if (visible.length === 7) break
    }
  }
  const nodes = positions[visible.length - 1]
  const shown = links.filter((e) => visible.includes(e.a) && visible.includes(e.b))
  const legend = [...new Set(shown.map((e) => e.kind))]
  const at = (name: string) => nodes[visible.indexOf(name)]
  const cycle = (step: number) =>
    setPartner(other(direct[(index + step + direct.length) % direct.length], center))
  function move(name: string) {
    if (name === center) {
      cycle(1)
      return
    }
    setFocus(name)
    setPartner(center)
  }
  function choose(e: Relationship) {
    const pivot = touches(e, center) ? center : e.a
    setFocus(pivot)
    setPartner(other(e, pivot))
  }
  const Icon = kinds[selected.kind].icon
  return (
    <section className="castGraph" aria-label="Character relationships">
      <div className="castHeading">
        <h2>
          <Network />
          Character map
        </h2>
        <div className="focusControls">
          <label>
            <select
              aria-label="Focus on a character"
              value={center}
              onChange={(e) => move(e.target.value)}
            >
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <button
            aria-label="Reset character map"
            title="Reset character map"
            onClick={() => {
              setFocus('')
              setPartner('')
            }}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <div className="graphFrame">
        <div className="graphLeft">
          <div className="network">
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              {shown.map((e) => {
                const [x, y] = at(e.a),
                  [x2, y2] = at(e.b)
                const active = selected === e
                const cross = !touches(e, center)
                const curve = cross ? 0.14 : 0.055
                const cx = (x + x2) / 2 - (y - y2) * curve,
                  cy = (y + y2) / 2 + (x - x2) * curve
                const d = 'M ' + x + ' ' + y + ' Q ' + cx + ' ' + cy + ' ' + x2 + ' ' + y2
                return (
                  <g
                    key={e.a + '|' + e.b}
                    className={active ? 'lit' : cross ? 'far' : ''}
                    style={ink(e.kind)}
                  >
                    <path className="thread" d={d} />
                    <path className="current" d={d} />
                    <path className="threadHit" onClick={() => choose(e)} d={d}>
                      <title>
                        {e.a} + {e.b} · {e.label}
                      </title>
                    </path>
                  </g>
                )
              })}
            </svg>
            {visible.map((name, i) => {
              const [x, y] = nodes[i]
              const tie =
                shown.find((e) => touches(e, name) && touches(e, center)) ??
                shown.find((e) => touches(e, name))!
              const lead = name === center
              return (
                <button
                  key={name}
                  className={'character' + (lead ? ' focus' : name === second ? ' partner' : '')}
                  onClick={() => move(name)}
                  aria-pressed={lead}
                  aria-label={'Explore ' + name}
                  title={name}
                  style={{ left: x + '%', top: y + '%', ...ink(lead ? selected.kind : tie.kind) }}
                >
                  <Portrait filmId={filmId} name={name} />
                  <span className="nameTag">{name}</span>
                </button>
              )
            })}
          </div>
          <div className="networkKey">
            {legend.map((kind) => (
              <span key={kind} style={ink(kind)}>
                {kind}
              </span>
            ))}
          </div>
        </div>
        <div className="tiePanel" style={ink(selected.kind)}>
          <div className="tiePager">
            <span>
              Connection <b>{index + 1}</b> / {direct.length}
            </span>
            {direct.length > 1 && (
              <div>
                <button aria-label="Previous connection" onClick={() => cycle(-1)}>
                  <ArrowLeft />
                </button>
                <button aria-label="Next connection" onClick={() => cycle(1)}>
                  <ArrowRight />
                </button>
              </div>
            )}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="tieContent" key={center + '|' + second}>
              <div className="tieLabel">
                <Icon />
                {selected.label}
              </div>
              <h3>
                {center}
                <span> × </span>
                {second}
              </h3>
              <p>{selected.detail}</p>
              <small>{selected.source}</small>
            </div>
          </div>
          <button className="followTie" onClick={() => move(second)}>
            Focus on {second}
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="graphTip">
        <span>
          {names.length} characters · {links.length} {links.length === 1 ? 'link' : 'links'}
        </span>{' '}
        Pick a character or line to explore.
      </div>
    </section>
  )
}
