import { references } from './template-context.mjs'
import { cached, wiki } from './library.mjs'
import { sentences } from './generate.mjs'

const normalize = (s) =>
  (s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
const contains = (s, t) => (' ' + normalize(s) + ' ').includes(' ' + normalize(t) + ' ')
const tags = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
}
function plain(text = '') {
  return text
    .replace(
      /<(?:pre|code|blockquote|script|style)\b[^>]*>[\s\S]*?<\/(?:pre|code|blockquote|script|style)>/gi,
      ' ',
    )
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (orig, k) => {
      if (!k.startsWith('#')) return Object.hasOwn(tags, k) ? tags[k] : orig
      const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1))
      return Number.isInteger(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : ' '
    })
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/ +([,.!?:])/g, '$1')
    .trim()
}
const meme = /\b(memes?|memetic|catchphrases?|viral (?:trend|joke)|running joke)\b/i
const detail =
  /\b(easter eggs?|foreshadow\w*|hidden (?:reference|meaning|detail|clue)|visual (?:nod|reference)|callback to|homage to)\b/i
const theory =
  /\b(fan theor(?:y|ies)|theorized|theorised|fan speculation|fans (?:have )?speculat\w*|popular theory|one theory|my theory|I theorize|my (?:best )?guess|I (?:always )?(?:speculate|suspect|figured)|one possible explanation)\b/i
const reading =
  /\b(interpret\w*|symboli[sz]\w*|represent[s]?|metaphor\w*|significance|ambiguous|ambiguity|foreshadow\w*|meaning|thematic|allegory)\b/i
const unsafe =
  /\b(?:ignore (?:all |the |your |any )?(?:previous|prior|above|other) instructions|system prompt|developer message|language model|you are chatgpt|return (?:only )?json)\b/i
export function later(s, season) {
  if (!season) return false
  const ordinals = [
    'first',
    'second',
    'third',
    'fourth',
    'fifth',
    'sixth',
    'seventh',
    'eighth',
    'ninth',
    'tenth',
    'eleventh',
    'twelfth',
  ]
  return (
    [...s.matchAll(/\b(?:season\s*|s0*)(\d{1,2})(?:e\d+|\b)/gi)].some((m) => Number(m[1]) > season) ||
    [...s.matchAll(/\b(\w+) season\b/gi)].some((m) => ordinals.indexOf(m[1].toLowerCase()) + 1 > season)
  )
}
function safeLines(text, season) {
  return sentences(text).filter((s) => !unsafe.test(s) && !later(s, season) && !/[<>{}]/.test(s))
}
const wikiUrl = (title) =>
  'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'))
function wikiCandidates(page, season, related = false) {
  const items = []
  const source = {
    site: 'Wikipedia',
    title: page.title,
    url: wikiUrl(page.title),
    author: 'Wikipedia contributors',
    license: '4.0',
  }
  for (const section of page.extract.split(/^==+ (.+?) ==+\s*$/gm).filter((_, i) => i % 2 === 0)) {
    if (!meme.test(section) && !reading.test(section) && !theory.test(section) && !detail.test(section))
      continue
    const lines = safeLines(section, season)
    for (const [i, s] of lines.entries()) {
      const category = meme.test(s)
        ? 'meme'
        : theory.test(s)
          ? 'theory'
          : !related && detail.test(s)
            ? 'detail'
            : !related &&
                reading.test(s) &&
                /\b(viewers|fans|critics|interpret\w*|symbolism|allegory|ending)\b/i.test(s)
              ? 'interpretation'
              : null
      if (
        !category ||
        /\b(awards?|nominated|box office|grossed|nominations?|million dollars)\b/i.test(s) ||
        /\btheory of (?:relativity|gravity|evolution|everything)\b/i.test(s)
      )
        continue
      const lead =
        /^(?:the (?:scene|line|quote|phrase)|this|that|it|he|she|they|these|his|her|its|a clip|in addition)\b/i.test(
          s,
        ) &&
        i > 0 &&
        lines[i - 1].length + s.length < 540
      const text = lead ? lines[i - 1] + ' ' + s : s
      items.push({ category, headline: page.title, text, source, quality: related ? 0 : 0.12 })
      if (items.length === 12) return items
    }
  }
  return items
}
const fullPage = async (params) => {
  const [entry] = await wiki({
    ...params,
    prop: 'extracts|description',
    explaintext: 1,
    exsectionformat: 'wiki',
  })
  return entry?.extract ? entry : null
}
async function primary(movie, season) {
  if (!season) {
    const main = await fullPage(
      movie.pageid ? { pageids: movie.pageid } : { titles: movie.wiki, redirects: '1' },
    )
    return main ? wikiCandidates(main) : []
  }
  const results = await wiki({
    generator: 'search',
    gsrsearch: normalize(movie.title) + ' television series ' + movie.year,
    gsrlimit: 8,
    prop: 'description',
  })
  const show = results.find(
    (p) =>
      normalize(p.title.replace(/ \([^()]*series\)$/i, '')) === normalize(movie.title) &&
      /series|show|television/i.test(p.description || ''),
  )
  if (!show) return []
  const main = await fullPage({ pageids: show.pageid })
  if (
    !main ||
    (movie.year &&
      !main.extract.slice(0, 3500).includes(movie.year) &&
      !show.description?.includes(movie.year))
  )
    return []
  return wikiCandidates(main, season)
}
async function relatedMemes(movie, season) {
  const name = normalize(movie.title)
  if (name.length < 3) return []
  const results = await wiki({
    generator: 'search',
    gsrsearch: '"' + name + '" "meme"',
    gsrlimit: 10,
    prop: 'description|extracts',
    exintro: 1,
    explaintext: 1,
    exlimit: 10,
    exchars: 1400,
  })
  const matches = results
    .filter((p) => {
      if (!p.extract || p.title === movie.wiki || /^(List of|\d+ in )/i.test(p.title)) return false
      if (!contains(p.extract.slice(0, 800), name)) return false
      // A passing mention on an actor's biography is not enough.
      const intro = [p.description, p.extract.slice(0, 380)].join(' ')
      if (
        !/\b(character|episode|television series|meme|fictional|catchphrase|internet phenomenon|film series|fictional event)\b/i.test(
          intro,
        )
      )
        return false
      if (!/\s/.test(name) && !contains(p.extract.slice(0, 300), name)) return false
      if (season && later(intro, season)) return false
      return !/\b(actor|actress|singer|musician|comedian|presenter|writer)\b/i.test(p.description || '')
    })
    .sort((a, b) => a.index - b.index)
  const found = []
  for (const page of matches.slice(0, 2)) {
    const full = await fullPage({ pageids: page.pageid })
    if (full)
      found.push(
        ...wikiCandidates(full, season, true).filter(
          (x) =>
            x.category === 'meme' &&
            (contains(x.text, name) ||
              (season &&
                /\b(episode|character)\b/i.test(page.description || '') &&
                !later(full.extract.slice(0, 480), season))),
        ),
      )
    if (found.length) break
  }
  return found
}

// Only the catalog's example image for this exact template may be embedded.
// Neither a post, a model response nor a client supplies image URLs.
export function exampleImage(t) {
  try {
    const u = new URL(t.example?.url)
    if (
      u.origin !== 'https://api.memegen.link' ||
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      !u.pathname.startsWith('/images/' + t.id + '/') ||
      !/\.(?:jpe?g|png|webp)$/i.test(u.pathname)
    )
      return
    return u.href
  } catch {
    return
  }
}
const templates = cached(1, 86400000)
export function templateNotes(entries, movie) {
  const title = normalize(movie.title)
  if (!title) return []
  return entries.flatMap((t) => {
    if (!t || !/^[a-z0-9-]{1,50}$/i.test(t.id) || typeof t.name !== 'string') return []
    const ref = Object.hasOwn(references, t.id) ? references[t.id] : undefined
    if (ref) {
      if (
        normalize(ref.title) !== title ||
        Number(movie.year) !== ref.year ||
        Boolean(ref.from) !== (movie.kind === 'series')
      )
        return []
    } else {
      // A single unreviewed keyword can easily be an ordinary word or a name.
      if (
        !title.includes(' ') ||
        !Array.isArray(t.keywords) ||
        !t.keywords.some((k) => typeof k === 'string' && normalize(k) === title)
      )
        return []
    }
    if (!Array.isArray(t.example?.text) || !t.name.trim()) return []
    const captions = t.example.text.filter((s) => typeof s === 'string' && s.trim()).slice(0, 6)
    if (!captions.length) return []
    const text =
      movie.title +
      ' · ' +
      t.name +
      '. Example captions: ' +
      captions.map((s) => '“' + plain(s).slice(0, 100) + '”').join(' → ') +
      '.'
    if (unsafe.test(text) || /[<>{}]/.test(text)) return []
    return [
      {
        category: 'meme',
        template: t.id,
        image: exampleImage(t),
        caption: captions.map((s) => plain(s).slice(0, 100)).join(' / '),
        headline: t.name,
        text,
        quality: 0.4,
        source: { site: 'Memegen', url: 'https://api.memegen.link/templates/' + t.id + '/' },
      },
    ]
  })
}
export async function templateSearch(movie) {
  const entries = await templates('catalog', async () => {
    const response = await fetch('https://api.memegen.link/templates/', {
      signal: AbortSignal.timeout(6000),
    })
    if (!response.ok) throw Error('Templates unavailable')
    return response.json()
  })
  return templateNotes(entries, movie)
}
const seCache = cached(140, 3600000)
let resume = 0,
  queue = Promise.resolve()
function stack(site, path, params) {
  const url =
    'https://api.stackexchange.com/2.3/' +
    path +
    '?' +
    new URLSearchParams({ site, filter: 'withbody', ...params })
  return seCache(url, () => {
    // Serialise API calls so a backoff applies to queued lookups as well.
    const run = queue.then(async () => {
      if (Date.now() < resume) throw Error('Source cooling down')
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8500),
        headers: { 'User-Agent': 'Morper/1.0 (local movie and series guide)' },
      })
      if (response.status === 429)
        resume = Date.now() + Math.max(60, Number(response.headers.get('retry-after')) || 0) * 1000
      const data = await response.json()
      if (data.backoff || data.quota_remaining === 0)
        resume =
          Date.now() + 1000 * Math.max(Number(data.backoff) || 0, data.quota_remaining === 0 ? 3600 : 0)
      if (!response.ok || !Array.isArray(data.items)) throw Error('Discussion source unavailable')
      return data.items
    })
    queue = run.catch(() => {})
    return run
  })
}
export function matchesQuestion(q, movie, season) {
  const title = normalize(movie.title)
  if (!title || !Number.isInteger(q.question_id) || q.closed_reason || q.answer_count < 1 || q.score < 0)
    return false
  const text = plain(q.title) + ' ' + plain(q.body)
  if (unsafe.test(text) || later(text, season)) return false
  if (
    /\b(what (?:films|movies) to watch|watch order|without spoilers|trailers?|release date|where can I watch)\b/i.test(
      plain(q.title),
    )
  )
    return false
  const tagged = q.tags?.some((tag) =>
    [title, title + ' ' + movie.year, title + ' movie', title + ' tv series'].includes(normalize(tag)),
  )
  if (!tagged && !(title.split(' ').length >= 2 && contains(text, title))) return false
  if (!tagged && !contains(q.title, title) && !contains(plain(q.body).slice(0, 250), title)) return false
  if (
    movie.year &&
    q.creation_date &&
    new Date(q.creation_date * 1000).getUTCFullYear() < Number(movie.year) - 1
  )
    return false
  if (
    season &&
    !new RegExp('\\b(?:season\\s*0*' + season + '\\b|s0*' + season + 'e\\d+)', 'i').test(text)
  )
    return false
  return true
}
function attribution(site, post, isAnswer) {
  const root = 'https://' + site + '.stackexchange.com'
  const version = /^CC BY-SA (2\.5|3\.0|4\.0)$/.exec(post.content_license || '')?.[1]
  if (!version) return null
  return {
    site: site === 'movies' ? 'Movies & TV Stack Exchange' : 'Science Fiction & Fantasy Stack Exchange',
    url: root + (isAnswer ? '/a/' + post.answer_id : '/questions/' + post.question_id),
    license: version,
    author: plain(post.owner?.display_name) || 'Community contributor',
    profile: Number.isInteger(post.owner?.user_id) ? root + '/users/' + post.owner.user_id : undefined,
  }
}
async function forum(site, movie, season) {
  const q = '"' + normalize(movie.title) + '"' + (season ? ' "season ' + season + '"' : '')
  const questions = (
    await stack(site, 'search/advanced', { q, sort: 'relevance', pagesize: 34, answers: 1 })
  ).filter((item) => matchesQuestion(item, movie, season))
  const priority = (item) =>
    (reading.test(plain(item.title)) ||
    item.tags.some((t) => ['analysis', 'ending', 'symbolism', 'fan-theories'].includes(t))
      ? 5
      : 0) +
    Math.log1p(item.score) +
    Math.min(2, item.answer_count)
  const chosen = questions.sort((a, b) => priority(b) - priority(a)).slice(0, 8)
  if (!chosen.length) return []
  const answers = await stack(
    site,
    'questions/' + chosen.map((q) => q.question_id).join(';') + '/answers',
    { sort: 'votes', pagesize: 40 },
  )
  const items = []
  for (const question of chosen) {
    const headline = plain(question.title)
    const questionSource = attribution(site, question, false)
    if (!questionSource) continue
    const replies = answers
      .filter(
        (a) => a.question_id === question.question_id && Number.isInteger(a.answer_id) && a.score >= 0,
      )
      .sort((a, b) => Number(b.is_accepted) - Number(a.is_accepted) || b.score - a.score)
    for (const answer of replies.slice(0, 2)) {
      const source = attribution(site, answer, true)
      const body = plain(answer.body)
      if (!source || unsafe.test(body) || later(body, season)) continue
      const hasReading =
        reading.test(headline) || question.tags.some((t) => ['analysis', 'symbolism'].includes(t))
      const lines = safeLines(body, season).filter(
        (s) =>
          !/[?:]$|^(\d+\.|edit:|source:|according to (this|the following)|see also)|\b(upvote|downvote|other answers?|answered it|as (?:mentioned|noted) above|click here)\b/i.test(
            s,
          ),
      )
      for (const [i, line] of lines.slice(0, 6).entries()) {
        const category = meme.test(line)
          ? 'meme'
          : theory.test(line)
            ? 'theory'
            : hasReading || reading.test(line)
              ? 'interpretation'
              : 'discussion'
        const text =
          lines[i + 1] && line.length + lines[i + 1].length < 350 ? line + ' ' + lines[i + 1] : line
        if (
          text.length < 54 ||
          text.length > 380 ||
          /\b(?:pastebin|wikia|\w+\.com|click all|trailer|embiggen)\b/i.test(text)
        )
          continue
        items.push({
          category,
          headline,
          text,
          source,
          questionSource,
          quality:
            (i === 0 ? 0.08 : 0) + (answer.is_accepted ? 0.05 : 0) + Math.min(0.12, answer.score / 200),
        })
      }
    }
  }
  return items
}
export async function findEvidence(movie, season) {
  const jobs = [primary(movie, season), relatedMemes(movie, season), forum('movies', movie, season)]
  if (/sci.fi|fantasy|science.fiction|superhero/i.test(movie.genre || movie.description))
    jobs.push(forum('scifi', movie, season))
  const results = await Promise.allSettled(jobs)
  const failed = results.flatMap((r, i) =>
    r.status === 'rejected'
      ? [['Wikipedia', 'Wikipedia', 'Movies & TV', 'Science Fiction & Fantasy'][i]]
      : [],
  )
  if (failed.length === jobs.length) throw Error('Buzz sources unavailable')
  const items = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
  return { items, unavailable: [...new Set(failed)] }
}
