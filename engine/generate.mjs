import { encode, dot } from './encoder.mjs'
import { plotRelationships } from '../src/relationships.ts'
import { article, facts, history, page } from './library.mjs'
import { rewrite } from './writer.mjs'

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
export function sentences(text = '') {
  return [
    ...segmenter.segment(
      text
        .replace(/^=+.*=+$/gm, '')
        .replace(/\s+/g, ' ')
        .trim(),
    ),
  ]
    .map((s) => s.segment.trim())
    .filter((s) => s.length > 23 && s.length < 500 && !s.includes('http'))
}
const join = (xs) => new Intl.ListFormat('en').format(xs)
const safeName = (s) => typeof s === 'string' && s.length < 65 && !/[\n<>{}]/.test(s)
const key = (e) => e.title + ' (' + e.year + ')'
const unique = (xs) => [...new Set(xs)]
const castRoles = (f, limit = 12) => f.cast.filter((c) => safeName(c.name)).slice(0, limit)
const emptyFacts = { cast: [], genres: [], directors: [], based: [], locations: [], series: [] }
export async function prepare(id, mode) {
  const movie = await page(id)
  const graph = mode === 'catch' ? await history(movie) : { titles: [], incomplete: false }
  return { movie, ...graph }
}

// Map each query to the most semantically relevant sentences. For long plots
// sample across the entire story, preserving temporal order and the ending.
async function ranker(lines, queries) {
  const matrix = await encode([...queries, ...lines])
  return (query, index) => dot(matrix[queries.indexOf(query)], matrix[queries.length + index])
}
function best(lines, score) {
  return lines.map((s, i) => [s, score(s, i), i]).sort((a, b) => b[1] - a[1])[0]?.[0] || ''
}
const conflict =
  'An important decision, conflict, or turning point changes the main characters and their relationships.'
const motivation =
  'What does this person want? An ally, enemy, friend, family member or rival influences a choice.'
const debate =
  'Viewers disagree about the character choices, performances, meaning, or ending of this film.'
const memeQuery = 'An internet meme or viral catchphrase became popular with fans.'
const theoryQuery = 'Fans speculate or propose a theory, a different explanation or interpretation.'
const questions = [conflict, motivation, debate, memeQuery, theoryQuery]

export async function digest(plot, roles, level, topic = '') {
  const all = sentences(plot)
  const lines =
    all.length <= 74
      ? all
      : all.filter((_, i) => i === all.length - 1 || i % Math.ceil(all.length / 72) === 0)
  if (!lines.length) return { story: [], people: [] }
  const score = await ranker(lines, [conflict, motivation, ...(topic ? [topic] : [])])
  const count = Math.min(Math.max(1, Math.floor(lines.length / 3)), [3, 5, 7][level])
  const story = []
  const reference = /\b(she|he|they|him|her|them|their|his|it|its|latter|former)\b/i
  // Keep adjacent sentences together to give pronouns and consequences context.
  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * lines.length) / count)
    const end = Math.floor(((i + 1) * lines.length) / count)
    const width = Math.min(end - start, level === 0 ? 2 : 3)
    let at = start,
      top = -Infinity
    if (i === count - 1) at = Math.max(start, end - width)
    else if (i > 0)
      for (let j = start; j <= end - width; j++) {
        const relevance =
          lines
            .slice(j, j + width)
            .reduce((sum, s, n) => sum + score(conflict, j + n) + (topic ? score(topic, j + n) : 0), 0) /
          width
        const quality =
          relevance - (reference.test(lines[j]) ? 0.18 : 0) - (lines[j].length < 60 ? 0.08 : 0)
        if (quality > top) {
          top = quality
          at = j
        }
      }
    story.push((count === 1 ? lines : lines.slice(at, at + width)).join(' '))
  }
  const used = new Set()
  const people = roles
    .map(({ actor, name, mention }) => {
      const names = (mention || name)
        .replace(/\s*\([^)]*\)/g, '')
        .split(/[\s/]+/)
        .filter(
          (w) =>
            w.length >= 3 && !/^(the|and|Mrs|Sir|Agent|Captain|Professor|Doctor|King|Queen)$/i.test(w),
        )
      const matches = lines
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => names.some((n) => s.split(/[^\p{L}\p{M}-]+/u).includes(n)))
      const relevance = ({ s, i }) =>
        score(motivation, i) +
        (names.some((n) => s.startsWith(n + ' ')) ? 0.32 : 0) -
        (/^(She|He|They|It|This|Her|His|Their)\b/.test(s) ? 0.4 : 0)
      const line = matches
        .filter((x) => !used.has(x.s))
        .sort((a, b) => relevance(b) - relevance(a))[0]?.s
      if (line) used.add(line)
      return { name, actor, detail: line || '', mentions: matches.length }
    })
    .sort((a, b) => b.mentions - a.mentions)
  return { story, people }
}
export async function fanNotes(source, posts) {
  const candidates = [
    ...posts.flatMap((p) =>
      sentences(p.text)
        .slice(0, 5)
        .map((s) => ({ s, source: p.url, sub: p.sub })),
    ),
    ...sentences(source.culture)
      .slice(0, 16)
      .map((s) => ({ s, source: 'Wikipedia' })),
    ...sentences(source.reception)
      .slice(0, 20)
      .map((s) => ({ s, source: 'Wikipedia' })),
  ].filter((x) => !/\b(million|box office|opening weekend)\b/i.test(x.s))
  if (!candidates.length) return []
  const score = await ranker(
    candidates.map((x) => x.s),
    questions,
  )
  const used = new Set(),
    notes = []
  for (const [label, query, test] of [
    [
      'Meme reference',
      memeQuery,
      (x) => /\b(meme[s]?|catchphrase|went viral|internet phenomenon)\b/i.test(x.s),
    ],
    [
      'Interpretation',
      theoryQuery,
      (x) => /\b(theor(y|ies)|speculat\w*|interpret\w*|symboli[sz]\w*)\b/i.test(x.s),
    ],
    ['Reddit perspective', debate, (x) => !!x.sub],
    [
      'Critical reception',
      debate,
      (x) =>
        !x.sub && /\b(review\w*|critics?|praised|approval|rating|audiences?|performances?)\b/i.test(x.s),
    ],
  ]) {
    const pick = best(candidates, (x, i) => (test(x) && !used.has(x.s) ? score(query, i) : -Infinity))
    if (pick && test(pick) && !used.has(pick.s)) {
      notes.push({ ...pick, label })
      used.add(pick.s)
    }
  }
  return notes
}
export function articleCast(text) {
  return [...text.matchAll(/^([^:\n]{3,45}?) as ([^:\n,]{2,48})(?=[:\n,]|$)/gm)].map(
    ([, actor, name]) => ({ actor, name }),
  )
}
export async function larp(movie, level, posts, env) {
  const [source, meta] = await Promise.all([
    article(movie.pageid),
    facts(movie.qid).catch(() => emptyFacts),
  ])
  if (!source) throw new Error('Missing article')
  const roles = [...articleCast(source.cast), ...castRoles(meta, 48)].filter(
    (r, i, a) => a.findIndex((x) => x.actor === r.actor) === i,
  )
  const plot = source.plot || source.lead.split('\n')[0]
  // Credit order can place the protagonist after the supporting cast.
  const { story, people: ranked } = await digest(plot, roles.slice(0, 48), level)
  const people = ranked.slice(0, 18)
  const notes = level ? await fanNotes(source, posts) : []
  const main = people[0]?.name
  const guide = {
    story,
    people,
    relationships: plotRelationships(
      people.map((p) => p.name),
      movie.title,
      plot,
    ),
    notes,
    posts: posts.map(({ title, url, sub }) => ({ title, url, sub })),
    prompt: main
      ? 'Which decision by ' + main + ' changes the story most, and what would you have done instead?'
      : 'What would you change about the ending of ' + movie.title + '?',
    quiz:
      main && people.length >= 3
        ? ['Who plays ' + main + '?', ...people.slice(0, 3).map((p) => p.actor)]
        : [],
    limited: !source.plot,
  }
  return rewrite('larp', guide, env, { plot: source.plot, level })
}

const lenses = [
  ['action adventure', 'Watch who takes the biggest risks, and who has to deal with the consequences.'],
  [
    'science fiction dystopian speculative future',
    'Notice which rules of this world people take for granted. Who benefits from those rules?',
  ],
  [
    'mystery thriller detective',
    'Keep track of what each person actually knows and what they only suspect.',
  ],
  [
    'romantic drama romance',
    'Look for the gap between what people say they want and the choices they make.',
  ],
  [
    'comedy satire',
    'Notice whose point of view makes a situation funny, and who becomes the target of the joke.',
  ],
  ['fantasy mythology epic', 'Pay attention to which stories about the past the characters believe.'],
  [
    'horror suspense',
    'Listen for how changes in sound tell you when a familiar place stops feeling safe.',
  ],
  [
    'documentary historical biography',
    'Notice whose account of events is foregrounded and whose perspective is missing.',
  ],
  [
    'animation family',
    'Watch how movement and color tell you how the characters feel before they speak.',
  ],
]
async function primer(movie, meta) {
  const genres = meta.genres.map((s) => s.replace(/ film$/i, ''))
  const context = [movie.description, ...genres].join(' ')
  const prompts = lenses.map((l) => l[0])
  const score = await ranker(prompts, [context])
  const focus = best(lenses, (_, i) => score(context, i))
  const series = meta.series.filter(
    (s) => !/list of|productions|feature films|filmography|animated features/i.test(s),
  )
  return {
    overview: [
      movie.description,
      join(genres),
      series.length ? 'Part of ' + join(series) : '',
      meta.based.length ? 'Based on ' + join(meta.based) : '',
      meta.locations.length ? 'Setting · ' + join(meta.locations) : '',
    ].filter(Boolean),
    focus: focus[1],
    cast: meta.cast.slice(0, 6).map((c) => c.actor),
    roles: castRoles(meta).slice(0, 6),
  }
}
export async function catchup(prepared, level, spoilers, seen, env) {
  const { movie, titles } = prepared
  const meta = await facts(movie.qid).catch(() => emptyFacts)
  const basics = await primer(movie, meta)
  const eligible = titles.filter((t) => !seen.includes(key(t)) && (level === 2 || !t.optional))
  const edges = []
  for (const t of eligible) {
    const prior = await facts(t.qid).catch(() => emptyFacts)
    const cast = castRoles(prior)
    const shared = cast.filter((c) => meta.cast.some((m) => m.actor === c.actor || m.name === c.name))
    const selected = (shared.length ? shared : cast).slice(0, level === 0 ? 3 : 6)
    const names = unique(selected.map((c) => c.name))
    const background = selected.length
      ? selected.map((c) => c.actor + ' as ' + c.name).join(' · ')
      : 'An earlier film in the series.'
    let event = ''
    let relationships
    if (spoilers) {
      const source = await article(t.wiki).catch(() => null)
      if (source?.plot && source.title !== movie.wiki) {
        relationships = plotRelationships(names, t.title, source.plot)
        const summary = await digest(
          source.plot,
          [],
          level === 0 ? 0 : 1,
          'What happened to ' + join(names) + ' in ' + t.title + '?',
        )
        event = summary.story.join(' ')
      }
    }
    edges.push({
      ...t,
      topics: names,
      people: join(names.slice(0, 3)) || t.title,
      background,
      event,
      relationships,
    })
  }
  // No target title, target article, discussions or reviews reach the catch-up writer.
  const written =
    spoilers && edges.some((e) => e.event) ? await rewrite('catch', { edges }, env) : { edges }
  return { ...written, basics }
}
