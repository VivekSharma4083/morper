export type Kind = 'Allies' | 'Conflict' | 'Family' | 'Love' | 'Context'
export type Tie = [string, string, Kind, string, string]
export type Relationship = {
  a: string
  b: string
  kind: Kind
  label: string
  detail: string
  source: string
}

type Episode = { number: number; summary: string }
type CastStory = {
  relationships?: Relationship[]
  story: string[]
  people: { name: string; detail: string }[]
  sourceNotes?: string[]
  episodes?: Episode[]
}
type Prior = {
  title: string
  topics: string[]
  actors?: string[]
  event: string
  episodes?: Episode[]
  relationships?: Relationship[]
}

// A passage can contain both allies and opponents. Only classify an explicit
// relationship between two matched names, never the sentence as a whole.
function describe(between: string, after: string): [Kind, string] {
  const text = between.toLowerCase().trim()
  if (text === 'and') {
    const predicate = after.trimStart().replace(/^(?:are|become) (?:now )?/i, '')
    if (
      /^(?:romantically involved|married to each other|in love with each other|a couple|lovers)\b/i.test(
        predicate,
      )
    )
      return ['Love', 'Romance']
    if (/^(?:siblings|brothers|sisters|cousins)\b/i.test(predicate)) return ['Family', 'Family ties']
    if (
      /^(?:best friends|childhood friends|allies|join forces|team up|work together)\b/i.test(predicate)
    )
      return ['Allies', 'Allies']
    if (/^(?:rivals|enemies|fight each other|face off against each other)\b/i.test(predicate))
      return ['Conflict', 'In conflict']
  }
  if (
    /^(?:['’]s|,?\s*(?:and |with )?(?:his|her|their)) (?:older |younger |adopted |half-)?(?:son|daughter|sister|brother|father|mother|cousin|uncle|aunt|dad|mom),?$/.test(
      text,
    )
  )
    return ['Family', 'Family ties']
  if (
    /^(?:['’]s|,?\s*(?:and |with )?(?:his|her|their)) (?:wife|husband|boyfriend|girlfriend|fianc[ée]e?),?$/.test(
      text,
    )
  )
    return ['Love', 'Partners']
  if (
    /^(?:attacks|fights|betrays|confronts|threatens|battles|challenges|turns against|is attacked by|is betrayed by)$/.test(
      text,
    )
  )
    return ['Conflict', 'In conflict']
  if (
    /^(?:teams up with|joins forces with|helps|rescues|protects|saves|is rescued by|is helped by)$/.test(
      text,
    )
  )
    return ['Allies', 'Helping hand']
  if (/^(?:loves|falls in love with|marries|is married to|is in love with)$/.test(text))
    return ['Love', 'Romance']
  return ['Context', 'In the same passage']
}

const escape = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
const token = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
function matchers(names: string[]) {
  // Ambiguous first names and surnames are not sufficient evidence for a link.
  const parts = names.map((name) => token(name).split(' '))
  return names.map((name, i) => {
    const aliases = [
      name,
      ...parts[i].filter(
        (t) =>
          t.length > 2 &&
          !/^(the|mrs|miss|sir|lady|doctor|captain|professor|agent|king|queen|and|van)$/.test(t) &&
          !parts.some((other, j) => j !== i && other.includes(t)),
      ),
    ]
    return {
      name,
      re: new RegExp(
        '(?<![\\p{L}\\p{N}])(?:' + aliases.map(escape).join('|') + ')(?![\\p{L}\\p{N}])',
        'iu',
      ),
    }
  })
}
const breaks = new Intl.Segmenter('en', { granularity: 'sentence' })
type Evidence = { source: string; text: string }
function connect(cast: string[], source: string, passages: Evidence[]) {
  const names = [...new Set(cast.map((name) => name.trim()).filter(Boolean))].slice(0, 18)
  if (names.length < 2) return []
  const patterns = matchers(names)
  const links = new Map<string, Relationship>()
  const key = (a: string, b: string) => [a, b].sort().join('|')
  // Episode summaries come first so an exact episode can be shown as the source.
  for (const entry of passages) {
    if (!entry.text) continue
    for (const { segment } of breaks.segment(entry.text)) {
      const detail = segment.trim()
      const hits = patterns
        .flatMap(({ name, re }) => {
          const match = re.exec(detail)
          return match ? [{ name, index: match.index, end: match.index + match[0].length }] : []
        })
        .sort((a, b) => a.index - b.index)
      for (let i = 1; i < hits.length; i++) {
        const left = hits[i - 1],
          right = hits[i]
        if (right.index < left.end) continue
        const a = left.name,
          b = right.name
        const [kind, label] = describe(detail.slice(left.end, right.index), detail.slice(right.end))
        const id = key(a, b)
        if (!links.has(id) || (links.get(id)?.kind === 'Context' && kind !== 'Context')) {
          links.set(id, { a, b, kind, label, detail, source: entry.source })
        }
      }
    }
  }
  // Sparse credits (including names-only mode) still support a shared cast
  // connection. Do not turn a cast list into a claim that two people met.
  const connected = new Set([...links.values()].flatMap((t) => [t.a, t.b]))
  const anchor = names.find((n) => connected.has(n)) ?? names[0]
  for (const name of names) {
    if (name === anchor || connected.has(name)) continue
    links.set(key(anchor, name), {
      a: anchor,
      b: name,
      kind: 'Context',
      label: 'Shared cast',
      detail:
        'Both characters are listed in this guide. It doesn’t establish a direct relationship between them.',
      source,
    })
  }
  return [...links.values()].sort((a, b) => Number(a.kind === 'Context') - Number(b.kind === 'Context'))
}

function excerpts(source: string, episodes: Episode[] = [], lines: string[]): Evidence[] {
  return [
    ...episodes.map((ep) => ({ source: source + ' · Episode ' + ep.number, text: ep.summary })),
    ...lines.map((text) => ({ source, text })),
  ]
}
// On movie requests use the already retrieved plot before the writer shortens
// it. Only send the supporting sentence for each pair to the client.
export function plotRelationships(names: string[], source: string, plot: string) {
  return connect(names, source, [{ source, text: plot }])
}
export function storyRelationships(guide: CastStory, source: string) {
  if (guide.relationships?.length) return guide.relationships
  return connect(
    guide.people.map((p) => p.name),
    source,
    excerpts(source, guide.episodes, [
      ...(guide.sourceNotes ?? []),
      ...guide.story,
      ...guide.people.map((p) => p.detail),
    ]),
  )
}
// No target metadata or target credits are accepted here.
export function contextRelationships(edges: Prior[], events: boolean) {
  const pairs = new Map<string, Relationship>()
  const seriesNames = new Map<string, string>()
  for (const edge of edges) {
    // Series credits have one role per actor. Episode summaries can switch
    // between a given name and its nickname. Only use visible seasons here.
    const aliases = new Map<string, string>()
    edge.actors?.forEach((actor, i) => {
      const name = edge.topics[i]
      if (!actor || !name) return
      const first = seriesNames.get(actor) ?? name
      seriesNames.set(actor, first)
      aliases.set(name, first)
    })
    const evidence = events ? excerpts(edge.title, edge.episodes, [edge.event]) : []
    const links =
      events && edge.relationships?.length
        ? edge.relationships
        : connect(edge.topics, edge.title, evidence)
    for (const raw of links) {
      const link = { ...raw, a: aliases.get(raw.a) ?? raw.a, b: aliases.get(raw.b) ?? raw.b }
      if (link.a === link.b) continue
      const id = [link.a, link.b].sort().join('|')
      const prior = pairs.get(id)
      if (!prior || prior.label === 'Shared cast' || link.kind !== 'Context') pairs.set(id, link)
    }
  }
  return [...pairs.values()]
}
