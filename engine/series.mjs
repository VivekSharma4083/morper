import { cached, seriesCredits } from './library.mjs'
import { digest, fanNotes } from './generate.mjs'
import { rewrite } from './writer.mjs'
import { earlierSeasons } from '../src/season.ts'

const cache = cached(65, 3600000)
const clean = (s) =>
  (s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
function get(path) {
  return cache(path, async () => {
    const response = await fetch('https://api.tvmaze.com/' + path, {
      signal: AbortSignal.timeout(12000),
      headers: { 'User-Agent': 'Morper/1.0 (local series guide)' },
    })
    if (!response.ok) throw Error(response.status === 429 ? 'Source cooling down' : 'Show unavailable')
    return response.json()
  })
}
function info(show) {
  const year = show.premiered?.slice(0, 4) || ''
  const genre = show.genres?.join(', ') || show.type || 'Series'
  return {
    pageid: show.id,
    kind: 'series',
    wiki: show.name,
    title: show.name,
    year,
    genre,
    url: show.url,
    image: show.image?.medium || '',
    description: [year, genre, show.language].filter(Boolean).join(' · '),
  }
}
export async function searchSeries(q) {
  const matches = await get('search/shows?q=' + encodeURIComponent(q.trim().toLowerCase()))
  return matches.map(({ show }) => info(show))
}
function records(id) {
  if (!/^\d{1,10}$/.test(id)) throw Error('Invalid show')
  return get('shows/' + id + '?embed[]=episodes&embed[]=cast')
}
export async function seriesPage(id) {
  return info(await records(id))
}

export function timeline(raw) {
  const movie = info(raw)
  const groups = new Map()
  for (const ep of raw._embedded?.episodes || []) {
    if (
      !ep.season ||
      !ep.number ||
      ep.type !== 'regular' ||
      !ep.airdate ||
      !(Date.parse(ep.airstamp || ep.airdate) <= Date.now())
    )
      continue
    if (!groups.has(ep.season)) groups.set(ep.season, [])
    groups.get(ep.season).push({
      number: ep.number,
      name: ep.name,
      year: Number(ep.airdate.slice(0, 4)),
      airdate: ep.airdate,
      summary: clean(ep.summary),
      url: ep.url,
    })
  }
  const seasons = Array.from(groups, ([number, list]) => ({
    number,
    list: list.sort((a, b) => a.number - b.number),
  })).sort((a, b) => a.number - b.number)
  const cast = (raw._embedded?.cast || [])
    .map((c) => ({ name: c.character?.name, actor: c.person?.name }))
    .filter((c) => c.actor && c.name)
  return { movie, seasons, cast }
}
const titleKey = (t) => t.title + ' (' + t.year + ')'
const seasonOptions = (seasons) =>
  seasons.map((s) => ({ number: s.number, year: s.list[0].year, episodes: s.list.map((e) => e.number) }))
export function selectSeason(data, mode, season, episode) {
  const { movie, seasons } = data
  const selected = seasons.find((s) => s.number === season)
  if (!selected || !selected.list.some((e) => e.number === episode)) throw Error('Unknown episode')
  const titles =
    mode === 'catch'
      ? earlierSeasons(movie.title, seasonOptions(seasons), season, episode).map(({ numbers, ...t }) => {
          const allowed = new Set(numbers)
          const list = seasons
            .find((s) => s.number === t.number)
            .list.filter((e) => allowed.has(e.number))
          return { ...t, link: list[0].url, list }
        })
      : []
  return { movie, season, episode, titles, ...(mode === 'larp' ? { selected } : {}) }
}
// Bound the directory lookup to the original season's broadcast window.
export async function discussionDates(id, season) {
  const { seasons } = timeline(await records(id))
  const episodes = seasons.find((s) => s.number === season)?.list
  if (!episodes?.length) return
  return {
    start: Date.parse(episodes[0].airdate) / 1000,
    end: Date.parse(episodes.at(-1).airdate) / 1000,
    episodes: episodes.map((e) => e.number),
  }
}
// Public cast names for disambiguating meme tags.
export async function seriesCastTerms(id, through) {
  const raw = await records(id)
  const { cast, seasons } = timeline(raw)
  const episodes = seasons
    .filter((s) => s.number <= through)
    .flatMap((s) => s.list.map((ep) => ({ season: s.number, number: ep.number, summary: ep.summary })))
  const eligible = mentions(cast, plotOf(episodes))
  // Prefer credited names that occur in an eligible episode. If all of the
  // episode summaries are missing, restrict to the show's original leads.
  const people = eligible.length ? eligible : cast.slice(0, 3)
  return {
    episodes,
    credits: people,
    premise: clean(raw.summary)
      .slice(0, 470)
      .replace(/[^.!?]+$/, '')
      .trim(),
    castTerms: people.flatMap((c) => [c.name, c.actor, c.name.split(' ')[0]]),
    characters: people.map((c) => c.name),
  }
}
export async function seriesSetup(id) {
  const { movie, seasons } = timeline(await records(id))
  return { movie, seasons: seasonOptions(seasons), titles: [], incomplete: false }
}
export async function prepareSeries(id, mode, season, episode) {
  const data = timeline(await records(id))
  const plan = selectSeason(data, mode, season, episode)
  const fallback =
    data.cast.length < 4 && (mode === 'larp' || plan.titles.length)
      ? await seriesCredits(data.movie).catch(() => null)
      : null
  const cast = [...data.cast, ...(fallback?.cast || [])].filter(
    (c, i, a) => a.findIndex((p) => p.actor === c.actor) === i,
  )
  return { ...plan, cast, creditsWiki: fallback?.wiki }
}
function mentions(cast, plot, restricted = false) {
  const words = [...new Set(plot.match(/[\p{L}\p{M}]+/gu) || [])]
  const used = new Set()
  const matches = []
  for (const c of cast) {
    // Match given names and nicknames. A shared surname alone can introduce
    // relatives whose first appearance is in a future episode.
    const tokens =
      c.name
        .replace(/^((the|mrs?|officer|professor|dr|sir|captain)\.?\s+)/i, '')
        .match(/[\p{L}\p{M}]+/gu) || []
    const given = tokens[0]
    if (!given) continue
    const aliases = [...c.name.matchAll(/["']([\p{L}\p{M}]+)["']/gu)].map((m) => m[1])
    const short = words.find((w) => w.length >= 4 && given.startsWith(w))
    const hit = [given, ...aliases, short].find((w) => w && words.includes(w))
    if (!hit || used.has(hit)) continue
    used.add(hit)
    matches.push({ ...c, name: restricted ? hit : c.name, mention: hit })
    if (matches.length >= 15) break
  }
  return matches
}
function plotOf(list) {
  return list
    .map((e) => e.summary)
    .filter(Boolean)
    .join('\n')
}
export async function seasonStory(prepared, level, posts, env) {
  const { selected, cast, season, movie } = prepared
  const plot = plotOf(selected.list)
  const roles = mentions(cast, plot)
  const { story, people } = await digest(plot, roles, level)
  const lead = people[0]?.name
  const notes = level ? await fanNotes({ culture: '', reception: '' }, posts) : []
  const guide = {
    creditsWiki: prepared.creditsWiki,
    story,
    people,
    notes,
    season,
    episodes: selected.list,
    limited: selected.list.some((e) => !e.summary) || !story.length,
    posts: posts.map(({ title, url, sub }) => ({ title, url, sub })),
    prompt: lead
      ? 'Which decision by ' + lead + ' shaped this season the most?'
      : 'What changes between the opening and closing episodes of ' +
        movie.title +
        ' season ' +
        season +
        '?',
    quiz:
      people.length >= 3 ? ['Who plays ' + lead + '?', ...people.slice(0, 3).map((c) => c.actor)] : [],
  }
  return guide.limited ? { ...guide, engine: 'MiniLM' } : rewrite('larp', guide, env, { plot, level })
}
export async function seasonCatchup(prepared, level, spoilers, watched, env) {
  const { movie, titles, cast, season, episode } = prepared
  const edges = []
  for (const t of titles) {
    if (watched.includes(titleKey(t)) || (level !== 2 && t.optional)) continue
    const { list, ...header } = t
    const plot = plotOf(list)
    const roles = mentions(cast, plot, true).slice(0, 6)
    const topics = roles.map((c) => c.name)
    const recap = spoilers && plot ? (await digest(plot, [], level)).story.join(' ') : ''
    edges.push({
      ...header,
      topics,
      actors: roles.map((c) => c.actor),
      people: topics.slice(0, 3).join(', ') || 'Season ' + t.number,
      background:
        roles.map((c) => c.actor + ' as ' + c.name).join(' · ') ||
        list.length + ' earlier episode' + (list.length === 1 ? '' : 's'),
      event: recap,
      episodes: spoilers ? list : [],
    })
  }
  // Keep long series practical on CPU. Older optional recaps use selected
  // source sentences and only the latest two groups go to the local writer.
  const recent = edges.slice(-2)
  const result =
    spoilers && recent.some((e) => e.event)
      ? await rewrite('catch', { edges: recent }, env)
      : { edges: recent }
  return {
    ...result,
    edges: [...edges.slice(0, -2), ...result.edges],
    creditsWiki: prepared.creditsWiki,
    basics: {
      overview: [movie.description, 'Season ' + season + ' · Episode ' + episode],
      cast: [],
      roles: [],
      focus: titles.length
        ? 'This guide stops before season ' + season + ', episode ' + episode + '.'
        : 'Start here. There are no earlier regular episodes to recap.',
    },
  }
}
