import { later } from './buzz-sources.mjs'
import { sentences } from './generate.mjs'
import { storyLink } from './story-links.mjs'

export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
const ignored = new Set(
  'your yours their them that those this with then when what about have would which theres where these like from they were only into over just some after before much will says image funny meme season episode movie film show series first made than know there every wants goes while dont again same even being other another doesnt while still really also always make because never very more didnt last down everything minute good best going want things ever people next think gets time back come here look been tell'.split(
    ' ',
  ),
)
function terms(text) {
  return new Set(
    normalize(text)
      .split(' ')
      .filter((w) => w.length > 3 && !ignored.has(w))
      .map((w) => w.replace(/(?:ing|ed|s)$/, '').slice(0, 8)),
  )
}
const usable = (s, season) =>
  s &&
  s.length <= 250 &&
  !later(s, season) &&
  !/https?:|[<>{}\x60]|ignore .*instructions|system prompt|return .*json/i.test(s)
// Keep both "Clara" and "Clara’s" searchable without losing apostrophes
// inside a name such as O'Brien.
const forNames = (s) => normalize(s.replace(/[’']s\b/gi, ''))
const includes = (s, token) => (' ' + s + ' ').includes(' ' + token + ' ')
const unique = (list) => [...new Set(list.filter(Boolean))]

export function storyEvidence(movie, season, ocr = '', tags = []) {
  const words = normalize(ocr)
  const labels = normalize(tags.join(' '))
  const clue = forNames([ocr, ...tags].join(' '))
  const known = storyLink(movie, season, words, labels)
  if (known) return { ...known, words }
  const episodes = (movie.episodes || []).filter(
    (e) => Number.isInteger(e.season) && e.season <= season && e.season > 0,
  )
  const names = unique([
    ...(movie.characters || []),
    ...(movie.people || []).map(([name]) => name),
  ]).filter((n) => usable(n, season) && n.length < 60)
  const query = terms(words)
  const secondary = terms(labels)
  for (const term of terms(movie.title)) {
    query.delete(term)
    secondary.delete(term)
  }
  const matches = names.map((name) => {
    const full = normalize(name)
    const aliases = unique([full, ...full.split(' ').filter((t) => t.length >= 4 && !ignored.has(t))])
    return { name, aliases, hit: aliases.some((n) => includes(clue, n)) }
  })
  const candidates = []
  function add(text, episode) {
    for (const line of sentences(text || '').slice(0, 150)) {
      if (!usable(line, season) || !/[.!?。！？]['"’”)]?$/.test(line)) continue
      const norm = forNames(line)
      const cast = matches.filter((c) => c.aliases.some((n) => includes(norm, n)))
      const people = cast.filter((c) => c.hit)
      const namesOnly = terms(people.map((c) => c.name).join(' '))
      const topics = [...terms(line)].filter(
        (t) => !namesOnly.has(t) && (query.has(t) || secondary.has(t)),
      )
      // A common verb or a recurring character alone doesn't identify an episode.
      if (episode && (!topics.length || topics.length + people.length < 2)) continue
      const relevance =
        people.length * 5 + topics.reduce((score, t) => score + (query.has(t) ? 4 : 2), 0)
      let score = Number(cast.length > 0) + relevance
      if (episode && season === episode.season) score += 0.5
      if (/^(he|she|his|their|they|it|this|afterward|meanwhile|there|however|but)\b/i.test(line))
        score -= 1
      if (line.length > 170) score -= 1
      const cues = [...people.map((c) => c.name), ...topics]
      candidates.push({ detail: line, score, episode, relevance, cast, cues })
    }
  }
  // Prefer a title's opening setup over an arbitrary event when a fan remix
  // has no shared terms. Only use episode summaries from eligible seasons.
  add(movie.plot)
  add(movie.setup)
  add(movie.ending)
  add(movie.premise)
  for (const episode of episodes) add(episode.summary, episode)
  for (const [name, trait] of movie.people || []) {
    if (!trait) continue
    const first = sentences(trait)[0]
    if (first) add(name + ' — ' + first)
  }
  const hitNames = matches.filter((c) => c.hit).map((c) => c.name)
  const credit = movie.credits?.find((c) => hitNames.includes(c.name) && usable(c.actor, season))
  const matched = candidates.filter((c) => c.relevance).sort((a, b) => b.score - a.score)[0]
  const best =
    matched ?? (credit ? { detail: credit.name + ' is played by ' + credit.actor + '.' } : candidates[0])
  const selected = unique([...hitNames, ...(best?.cast || []).map((c) => c.name), ...names]).slice(0, 3)
  // A later reveal about the same pair can explain why a reaction is ironic.
  // Stay inside the matched film or the very same episode.
  const reveal =
    matched &&
    candidates
      .slice(candidates.indexOf(matched) + 1)
      .find(
        (c) =>
          c.episode === matched.episode &&
          matched.cues.filter((t) => c.cues.includes(t)).length >= 2 &&
          c.detail.length + matched.detail.length < 300 &&
          /\b(?:fallen in love|betrays?|secretly|turns out|revealed to be|really is|discovers? that|actually)\b/i.test(
            c.detail,
          ),
      )
  let detail = best?.detail
  if (reveal) {
    const line = reveal.detail.split(/;\s+/).at(-1)
    detail += ' ' + line[0].toUpperCase() + line.slice(1)
  }
  return {
    words,
    detail:
      detail ??
      (selected.length ? 'Characters in ' + movie.title + ' include ' + selected.join(', ') + '.' : ''),
    cast: hitNames.filter((name) => !detail?.includes(name)).slice(0, 2),
    background: !matched,
    episode:
      best?.episode && best.relevance
        ? 'S' + best.episode.season + ' · E' + best.episode.number
        : undefined,
    source: movie.pageid && best ? (movie.kind === 'series' ? 'TVmaze' : 'Wikipedia') : undefined,
    question: reveal
      ? 'Why is this reaction ironic knowing what happens between the characters?'
      : matched
        ? 'What makes this reaction funny in light of this scene? Name the contrast.'
        : 'Explain the punchline in the image. Treat the show or movie as background only.',
  }
}
