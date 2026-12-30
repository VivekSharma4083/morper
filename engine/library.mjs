import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, stat, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
// Public Wikimedia data only. Hold in-flight promises too, so concurrent guide
// requests don't trigger repeated downloads for the same film.
export function cached(limit, ttl = 3600000) {
  const map = new Map()
  return (key, fetcher) => {
    const hit = map.get(key)
    if (hit && hit.until > Date.now()) return hit.promise
    if (map.size >= limit) map.delete(map.keys().next().value)
    const promise = Promise.resolve()
      .then(fetcher)
      .catch((e) => {
        map.delete(key)
        throw e
      })
    map.set(key, { until: Date.now() + ttl, promise })
    return promise
  }
}
const cache = cached(100)
const movies = cached(180)
let resume = 0,
  queue = Promise.resolve()
const agent = 'MorperLocal/0.2 (local film guide prototype)'
const dir = join(process.cwd(), '.local', 'wikimedia')
async function store(file, data) {
  await mkdir(dir, { recursive: true })
  const files = (await readdir(dir)).filter((n) => /^[0-9a-f]{64}\.json$/.test(n))
  if (files.length >= 150) {
    const entries = await Promise.all(
      files.map(async (n) => ({ n, time: (await stat(join(dir, n))).mtimeMs })),
    )
    for (const { n } of entries.sort((a, b) => a.time - b.time).slice(0, 25)) await unlink(join(dir, n))
  }
  await writeFile(file, JSON.stringify(data))
}
async function request(site, params) {
  const url = 'https://' + site + '/w/api.php?' + new URLSearchParams({ format: 'json', ...params })
  return cache(url, () => {
    const run = queue.then(async () => {
      // Cache public records only, never user search strings or Reddit material.
      const file = params.generator
        ? null
        : join(dir, createHash('sha256').update(url).digest('hex') + '.json')
      if (file)
        try {
          if (Date.now() - (await stat(file)).mtimeMs < 86400000)
            return JSON.parse(await readFile(file, 'utf8'))
        } catch {}
      if (Date.now() < resume) throw new Error('Source cooling down')
      const r = await fetch(url, {
        headers: { 'User-Agent': agent },
        signal: AbortSignal.timeout(10000),
      })
      if (r.status === 429 || r.status === 503) {
        resume = Date.now() + 1000 * (Number(r.headers.get('retry-after')) || 10)
        throw new Error('Source cooling down')
      }
      if (!r.ok) throw new Error('Wikimedia unavailable')
      const data = await r.json()
      if (data.error) throw new Error('Wikimedia query failed')
      if (file) await store(file, data).catch(() => {})
      return data
    })
    queue = run.then(
      () => {},
      () => {},
    )
    return run
  })
}
export async function wiki(options) {
  const r = await request('en.wikipedia.org', { formatversion: '2', action: 'query', ...options })
  return r.query?.pages ?? []
}
// Read only the two credit columns of a matching show's cast table. Never
// import season appearances, plot text or character descriptions into a guide.
export function creditRows(text) {
  const credits =
    text.match(/^==\s*(?:Cast|Characters)[^=\n]*==\s*\n([\s\S]*?)(?=^==[^=]|(?![\s\S]))/im)?.[1] || ''
  const rows = credits.split(/^\|-.*$/m)
  const start = rows.findIndex((row) => /!\s*Character\s*\n!\s*(Portrayed by|Actor)/i.test(row))
  if (start < 0) return []
  const plain = (cell) => cell?.replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1').trim()
  const valid = (name) => name && /^[\p{L}\p{M} .'"’-]{2,65}$/u.test(name)
  const result = []
  for (const row of rows.slice(start + 1)) {
    const [name, actor] = row.split(/^\|/m).slice(1, 3).map(plain)
    if (valid(name) && valid(actor)) result.push({ name, actor })
    if (row.includes('|}')) break
  }
  return result
}
const creditsCache = cached(45)
export function seriesCredits({ title, year }) {
  return creditsCache(title + ' ' + year, async () => {
    if (!year || /[|[\]{}]/.test(title)) return
    const pages = await wiki({
      generator: 'search',
      gsrsearch: title + ' TV series ' + year,
      gsrlimit: 7,
      prop: 'description',
    })
    const match = pages.find(
      (p) =>
        p.title.replace(/ \([^()]*series\)$/i, '').toLowerCase() === title.toLowerCase() &&
        /\bseries\b/i.test(p.description),
    )
    if (!match) return
    const [entry] = await wiki({
      pageids: match.pageid,
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
    })
    const text = entry?.revisions?.[0]?.slots?.main?.content || ''
    if (!text.split(/^==[^=]/m)[0].includes(year)) return
    const cast = creditRows(text)
    if (cast.length) return { cast, wiki: entry.title }
  })
}
const thumb = { piprop: 'thumbnail', pithumbsize: 360, pilicense: 'any' }
export const filmPage = (p) =>
  p &&
  p.ns === 0 &&
  !p.missing &&
  (/\b(film|movie|documentary|motion picture)\b/i.test(p.description) || /\(.*film\)$/i.test(p.title)) &&
  !/soundtrack|series of films|film series|franchise|list of |video game|film festival|actor|filmmaker|film director|film studio/i.test(
    p.description,
  )
const clean = (t) => t.replace(/ \((?:[^()]* )?(?:film|movie)\)$/i, '')
const toHit = (p) => ({
  pageid: p.pageid,
  title: clean(p.title),
  wiki: p.title,
  description: p.description || p.title,
  year: (p.description || p.title).match(/\b(?:18|19|20)\d\d\b/)?.[0] || '',
  image: p.thumbnail?.source?.startsWith('https://upload.wikimedia.org/') ? p.thumbnail.source : '',
})
export async function search(q) {
  const query = q
    .replace(/[|[\]{}":]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
  if (!query) return []
  const options = { prop: 'description|pageimages|pageprops', ...thumb }
  const lookup = (term) => wiki({ ...options, generator: 'search', gsrsearch: term, gsrlimit: 24 })
  let pages = await lookup(query + ' film')
  if (!pages.some(filmPage)) pages = await lookup(query)
  const title = query.toLowerCase().replace(/ \d{4}$/, '')
  const score = (p) => (clean(p.title).toLowerCase() === title ? 0 : 50) + (p.index ?? 0)
  return pages
    .filter(filmPage)
    .sort((a, b) => score(a) - score(b))
    .slice(0, 10)
    .map((p) => {
      movies(String(p.pageid), () => ({ ...toHit(p), qid: p.pageprops?.wikibase_item }))
      return toHit(p)
    })
}
export async function page(id) {
  return movies(String(id), async () => {
    const [p] = await wiki({ pageids: id, prop: 'description|pageprops|pageimages', ...thumb })
    if (!filmPage(p)) throw new Error('Film not found')
    return { ...toHit(p), qid: p.pageprops?.wikibase_item }
  })
}
export async function article(id) {
  const [p] = await wiki({
    ...(typeof id === 'number' ? { pageids: id } : { titles: id, redirects: '1' }),
    prop: 'extracts|description',
    explaintext: 1,
    exsectionformat: 'wiki',
  })
  if (!p?.extract || !filmPage(p)) return null
  const [lead, ...sections] = p.extract.split(/\n== ([^=\n]+) ==\s*\n/)
  const chapter = (regex) => {
    const index = sections.findIndex((heading, i) => i % 2 === 0 && regex.test(heading))
    return index === -1 ? '' : sections[index + 1].trim().slice(0, 14000)
  }
  return {
    title: p.title,
    lead: lead.trim(),
    plot: chapter(/^(plot|synopsis|premise|story|plot summary|summary|narrative)$/i),
    cast: chapter(/^((voice |main )?cast|characters)/i),
    reception: chapter(/^(reception|critical response|critical reception|reviews)$/i),
    culture: chapter(
      /^(legacy|in popular culture|cultural impact|impact|themes|analysis|interpretations)$/i,
    ),
  }
}
const value = (c) => c?.mainsnak?.datavalue?.value
const field = (e, p) => e?.claims?.[p]?.filter((c) => c.rank !== 'deprecated') ?? []
const ids = (e, p) =>
  field(e, p)
    .map((c) => value(c)?.id)
    .filter(Boolean)
const quals = (c, p) => (c?.qualifiers?.[p] || []).map((s) => s.datavalue?.value).filter(Boolean)
async function wikidata(list, props) {
  const unique = [...new Set(list.filter((id) => /^Q\d+$/.test(id)))].slice(0, 50)
  if (!unique.length) return {}
  const data = await request('www.wikidata.org', {
    action: 'wbgetentities',
    ids: unique.join('|'),
    props,
    languages: 'en|mul',
    sitefilter: 'enwiki',
  })
  return data.entities
}
async function entity(qid) {
  return (await wikidata([qid], 'claims|labels|sitelinks|descriptions'))[qid]
}
function date(e) {
  return (
    field(e, 'P577')
      .map((c) => value(c)?.time?.slice(1, 11))
      .filter(Boolean)
      .sort()[0] || ''
  )
}
const words = (s) =>
  (s || '')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((w) => w.length > 2 && !['the', 'and', 'film', 'part', 'chapter'].includes(w)) || []
// A film can belong both to a fictional franchise and to a studio's production
// list. Follow direct predecessors first, then lock to their series qualifier.
export function predecessors(e, series) {
  const memberships = field(e, 'P179')
  const eligible = memberships.filter((c) => !series || value(c)?.id === series)
  const links = eligible
    .flatMap((c) => quals(c, 'P155').map((x) => ({ id: x.id, series: value(c)?.id })))
    .filter((x) => x.id)
  const direct = ids(e, 'P155')
    .map((id) => links.find((x) => x.id === id) || { id, series })
    .filter((x) => !series || !links.length || links.some((l) => l.id === x.id))
  if (direct.length) return direct.slice(0, 3)
  if (!series && memberships.length > 1) return []
  return links.slice(0, 3)
}
function cast(e) {
  return [...field(e, 'P161'), ...field(e, 'P725')]
    .slice(0, 20)
    .map((c) => ({ actor: value(c)?.id, role: quals(c, 'P453')[0]?.id, name: quals(c, 'P4633')[0] }))
}
export async function facts(qid) {
  const e = await entity(qid)
  const actors = cast(e)
  const keys = ['P136', 'P57', 'P144', 'P179', 'P840']
  const labels = await wikidata(
    [...keys.flatMap((k) => ids(e, k).slice(0, 4)), ...actors.flatMap((c) => [c.actor, c.role])],
    'labels',
  )
  const label = (id) => labels[id]?.labels?.en?.value || labels[id]?.labels?.mul?.value
  const terms = (p) => ids(e, p).map(label).filter(Boolean).slice(0, 3)
  return {
    directors: terms('P57'),
    genres: terms('P136'),
    based: terms('P144'),
    series: terms('P179'),
    locations: terms('P840'),
    cast: actors
      .map((c) => ({ actor: label(c.actor), name: label(c.role) || c.name }))
      .filter((c) => c.actor),
  }
}
function sharedActors(a, b) {
  const people = cast(a).map((c) => c.actor)
  return cast(b).filter((c) => people.includes(c.actor)).length
}
// Only verified predecessor relations. Same-year sequels require release dates.
// No synopsis, review, thread or ending for the selected film enters this walk.
export async function history(movie) {
  const root = await entity(movie.qid)
  if (!root) return { titles: [], incomplete: true }
  const titles = [],
    seen = new Set([movie.qid])
  let current = root,
    incomplete = false,
    series
  for (let step = 0; step < 6; step++) {
    const candidates = predecessors(current, series).filter((q) => !seen.has(q.id))
    if (!candidates.length) break
    const choices = (await Promise.all(candidates.map((q) => entity(q.id))))
      .filter((e) => {
        const title = e?.sitelinks?.enwiki?.title
        const released = date(e)
        const sameName = words(title).some((w) => words(current.sitelinks?.enwiki?.title).includes(w))
        const direct = ids(current, 'P155').includes(e?.id)
        const sharesRole = cast(current).some((a) => a.role && cast(e).some((b) => b.role === a.role))
        return (
          title &&
          title !== movie.wiki &&
          released &&
          date(current) &&
          released < date(current) &&
          (!series || !ids(e, 'P179').length || ids(e, 'P179').includes(series)) &&
          (sameName || sharesRole || (direct && sharedActors(current, e) > 0)) &&
          (/\b(film|movie|documentary)\b/i.test(e.descriptions?.en?.value) ||
            ids(e, 'P31').includes('Q11424'))
        )
      })
      .sort((a, b) => sharedActors(root, b) - sharedActors(root, a))
    const next = choices[0]
    if (!next) {
      incomplete = true
      break
    }
    const wiki = next.sitelinks.enwiki.title
    series ??= candidates.find((c) => c.id === next.id)?.series
    seen.add(next.id)
    titles.push({
      title: clean(wiki),
      wiki,
      qid: next.id,
      year: Number(date(next).slice(0, 4)),
      optional: step > 1,
      overlap: sharedActors(root, next),
    })
    current = next
    if (step === 5 && predecessors(next, series).length) incomplete = true
  }
  return { titles: titles.reverse(), incomplete }
}
