import { useState } from 'react'
import { cover, films } from './catalog'

// Focal point and diameter on the catalog's 300 × 450 poster grid.
// Only use an image where the character and continuity are unambiguous.
const portraits: Record<string, Record<string, [number, number, number]>> = {
  endgame: {
    'Tony Stark': [134, 79, 91],
    'Steve Rogers': [163, 197, 53],
    Thor: [190, 102, 52],
    'Natasha Romanoff': [98, 180, 52],
    'Bruce Banner': [141, 144, 38],
    'Scott Lang': [76, 138, 32],
    'Clint Barton': [80, 282, 37],
  },
  infinity: {
    Thanos: [165, 65, 75],
    Gamora: [230, 237, 34],
    'Peter Quill': [226, 197, 41],
    'Doctor Strange': [255, 85, 37],
    Thor: [194, 175, 50],
    'Wanda Maximoff': [44, 97, 38],
    'Peter Parker': [160, 257, 34],
  },
  across: {
    'Miles Morales': [104, 149, 110],
    'Gwen Stacy': [53, 239, 88],
    'Miguel O’Hara': [199, 70, 72],
  },
  oppenheimer: { 'J. Robert Oppenheimer': [149, 166, 98] },
  interstellar: { Cooper: [151, 108, 65] },
  batman: {
    'Bruce Wayne': [150, 87, 110],
    'Selina Kyle': [219, 151, 48],
    'Edward Nashton': [68, 145, 45],
    'Oswald Cobblepot': [149, 194, 37],
  },
  deadpool: { 'Wade Wilson': [75, 145, 166], Logan: [216, 116, 166] },
  dune2: {
    'Paul Atreides': [114, 62, 73],
    Chani: [193, 73, 62],
    'Lady Jessica': [149, 139, 57],
    Stilgar: [205, 164, 61],
    'Feyd-Rautha': [44, 139, 49],
    'Princess Irulan': [245, 127, 50],
    'Baron Harkonnen': [101, 158, 44],
    'Gurney Halleck': [253, 203, 54],
  },
  dune: {
    'Paul Atreides': [164, 98, 122],
    Chani: [57, 142, 69],
    'Lady Jessica': [115, 189, 66],
    'Duke Leto': [235, 142, 76],
    'Duncan Idaho': [194, 190, 71],
    Stilgar: [148, 263, 83],
  },
  dark: { 'Bruce Wayne': [144, 219, 55] },
  home: { 'Peter Parker': [134, 108, 114], MJ: [141, 202, 51], 'Doctor Strange': [187, 144, 53] },
}
const mcu = new Set(['endgame', 'infinity', 'home'])

export function Portrait({ name, filmId }: { name: string; filmId?: string }) {
  const [failed, fail] = useState('')
  const options =
    filmId && mcu.has(filmId)
      ? [filmId, 'endgame', 'infinity', 'home']
      : filmId === 'dune2'
        ? ['dune2', 'dune']
        : [filmId]
  const poster = options.find((id) => id && portraits[id]?.[name])
  const film = poster && films.find((f) => f.id === poster)
  const src = film ? cover(film) : ''
  const parts = name.replace(/^(The |Dr\. |Mr\. |Lady |Duke |Princess |J\. )/, '').split(/\s+/u)
  const initials = (parts[0][0] + (parts.length > 1 ? parts.at(-1)![0] : '')).toUpperCase()
  const [x, y, d] = poster ? portraits[poster][name] : [0, 0, 1]
  return (
    <span className="faceCrop" aria-hidden="true">
      {initials}
      {src && failed !== src && (
        <img
          alt=""
          draggable={false}
          src={src}
          onError={() => fail(src)}
          style={{
            width: 30000 / d + '%',
            left: 50 - (x * 100) / d + '%',
            top: 50 - (y * 100) / d + '%',
          }}
        />
      )}
    </span>
  )
}
