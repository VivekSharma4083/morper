import { cached } from './library.mjs'
import { readLimited } from './meme-discovery.mjs'
import { analyzeThread, combineThreads } from './discussion-roundup.mjs'
import { summarizeComments } from './comment-digest.mjs'

// Discovery and comment retrieval both use PullPush, an independent archive.
// Keep account details and original comments out of the responses and caches.
const base = 'https://api.pullpush.io/reddit/search/submission/'
const threadLimit = 5
const community = new Map([
  [49, 'brooklynninenine'],
  [44933, 'severanceappletvplus'],
  [46562, 'thelastofushboseries'],
  [53647, 'wednesdaytvseries'],
  [17861, 'dark'],
  [15299, 'theboys'],
  [82, 'gameofthrones'],
  [169, 'breakingbad'],
  [2993, 'strangerthings'],
  [43687, 'squidgame'],
  [269, 'peakyblinders'],
])
const words = (s) =>
  String(s)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}|['’]/gu, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const has = (line, term) => (' ' + line + ' ').includes(' ' + term + ' ')
const seasonNumber = /\b(?:season |s ?|series )0*(\d{1,2})(?=\b|e\d)|\b0*(\d{1,2})x\d/gi
const episodeNumber = /\b(?:s\d{1,2}e|episode |ep ?|\d{1,2}x)0*(\d{1,3})\b/i
const noLinks =
  /\b(nsfw|nsfl|leak(?:s|ed)?|piracy|torrent|download|free stream|pirated|porn|onlyfans|megathread weekly|weekly megathread|trailer|tickets|box office)\b/
const movieSubs = new Set([
  'movies',
  'flicks',
  'film',
  'films',
  'fantheories',
  'truefilm',
  'moviecritic',
  'marvel',
  'marvelstudios',
  'dc_cinematic',
  'batman',
  'dune',
  'comicbooks',
  'starwars',
  'harrypotter',
  'lotr',
  'horror',
  'scifi',
  'fantasy',
  'bollywood',
  'tollywood',
  'anime',
  'spiderman',
])
function guideLink(movie, season) {
  if (season || !/^\w{3,21}\/[a-z0-9]{4,12}$/i.test(movie.thread || '')) return
  const [sub, id] = movie.thread.split('/')
  return {
    sub,
    url: 'https://www.reddit.com/r/' + sub + '/comments/' + id + '/',
    label: 'From the guide',
    curated: true,
  }
}
const validSub = /^[a-z0-9_]{3,21}$/

export function threadSearch(movie, season, dates) {
  const title = words(movie.title)
  if (!title || title.length > 105) return
  const sub = season ? community.get(movie.pageid) || title.replaceAll(' ', '') : 'movies'
  const general = season && !validSub.test(sub)
  const url = new URL(base)
  const params = new URLSearchParams({
    subreddit: general ? 'television' : sub,
    title: season && !general ? 'discussion' : title + ' discussion',
    size: season ? '35' : '60',
    sort: 'desc',
    sort_type: 'score',
    fields: 'permalink,over_18,removed_by_category,created_utc',
  })
  if (season && dates?.start && dates?.end) {
    params.set('after', String(dates.start - 7 * 86400))
    params.set('before', String(dates.end + 14 * 86400))
  } else if (!season && /^\d{4}$/.test(movie.year) && Number(movie.year) >= 2005) {
    const year = Number(movie.year)
    params.set('after', String(Date.UTC(year - 1, 9, 1) / 1000))
    params.set('before', String(Date.UTC(year + 1, 6, 1) / 1000))
  }
  url.search = params
  return url
}

export function threadLinks(items, movie, season, sub, episodes = [], limit = 3) {
  const title = words(movie.title)
  const links = []
  for (const p of items) {
    if (
      !p ||
      p.over_18 !== false ||
      p.removed_by_category ||
      p.removed ||
      p.is_robot_indexable === false ||
      /^\[(?:deleted|removed)\]$/i.test(p.selftext || '')
    )
      continue
    const match = /^\/r\/([a-z0-9_]{3,21})\/comments\/([a-z0-9]{4,12})\/([a-z0-9_-]{1,160})\/?$/i.exec(
      p.permalink,
    )
    if (!match) continue
    const found = match[1].toLowerCase()
    if (sub ? found !== sub : season || !movieSubs.has(found)) continue
    const [, , id, slug] = match
    const line = words(slug)
    if (noLinks.test(line)) continue
    if ((!season || sub === 'television') && !has(line, title)) continue
    let label,
      score = 0,
      episode
    if (season) {
      const seasons = Array.from(line.matchAll(seasonNumber), (m) => Number(m[1] || m[2]))
      if (!seasons.length || !seasons.every((s) => s === season) || !/\bdiscussion\b/.test(line))
        continue
      const number = episodeNumber.exec(line)
      episode = number ? Number(number[1]) : undefined
      if (number && (!episode || (episodes.length && !episodes.includes(episode)))) continue
      label = episode ? 'Episode ' + episode + ' discussion' : 'Season ' + season + ' discussion'
      score = episode ? (episode === 1 ? 8 : episode === episodes.at(-1) ? 7 : 4) : 6
    } else {
      const years = line.replace(title, '').match(/\b(?:19|20)\d{2}\b/g)
      if (movie.year && years && !years.includes(String(movie.year))) continue
      if (/\bofficial discussion\b/.test(line)) {
        label = 'Official discussion'
        score = 9
      } else if (/\b(?:ending|endings|finale)\b/.test(line)) {
        label = 'Ending discussion'
        score = 6
      } else if (/\b(?:theory|theories)\b/.test(line)) {
        label = 'Fan theories'
        score = 6
      } else if (/\b(?:review|reviews|thoughts|discussion|opinions|rewatch)\b/.test(line)) {
        label = 'Viewer reactions'
        score = 4
      } else continue
      if (/\b(?:megathread|2nd|second|part 2 thread)\b/.test(line)) score -= 2
    }
    const url = 'https://www.reddit.com/r/' + found + '/comments/' + id + '/'
    links.push({ label, url, sub: found, episode, score })
  }
  // Prefer variety, then fill spare film slots with other distinct posts.
  const chosen = [],
    extra = [],
    seen = new Set()
  for (const { score, ...candidate } of links.sort((a, b) => b.score - a.score)) {
    const id = candidate.url.split('/comments/')[1]
    if (seen.has(id)) continue
    seen.add(id)
    if (chosen.some((p) => p.sub === candidate.sub && p.label === candidate.label)) {
      if (!season) extra.push(candidate)
    } else chosen.push(candidate)
    if (chosen.length === limit) break
  }
  return [...chosen, ...extra].slice(0, limit)
}

export function createThreadIndex(get = fetch, summarize = summarizeComments, embed) {
  const cache = cached(80, 30 * 60 * 1000)
  const digests = cached(100, 5 * 60 * 1000)
  let pause = 0,
    active = 0

  const waiting = []
  // Share concurrency and rate limits between discovery and comment samples.
  async function archive(url, timeout = 75000) {
    if (Date.now() < pause || waiting.length >= 8) throw Error('Archive busy')
    if (active >= 3) await new Promise((resolve) => waiting.push(resolve))
    else active++
    try {
      if (Date.now() < pause) throw Error('Archive paused')
      const res = await get(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
        headers: {
          Accept: 'application/json',
          'User-Agent':
            'Morper/1.0 (noncommercial movie discussion overviews; https://morper-production.up.railway.app/)',
        },
      })
      if (res.status === 429 || res.status === 503) {
        const retry = res.headers.get('retry-after')
        pause = Date.now() + Math.max(60000, Number(retry) * 1000 || Date.parse(retry) - Date.now() || 0)
      }
      const bytes = await readLimited(res, 1600000)
      const { data } = JSON.parse(bytes.toString('utf8'))
      if (!Array.isArray(data)) throw Error('Bad archive response')
      return data
    } finally {
      if (waiting.length) waiting.shift()()
      else active--
    }
  }
  function collect(thread) {
    const comments = new URL('https://api.pullpush.io/reddit/search/comment/')
    comments.search = new URLSearchParams({
      link_id: thread,
      size: '100',
      fields:
        'id,link_id,parent_id,body,author,subreddit,removed,removal_reason,removed_by_category,banned_by,stickied,distinguished,collapsed,quarantined,over_18,is_robot_indexable,subreddit_type',
      sort_type: 'score',
      sort: 'desc',
    })
    return archive(comments)
  }
  async function lookup(movie, season, dates, commentsFor) {
    const url = threadSearch(movie, season, dates)
    const report = { links: [], unavailable: false }
    const key = JSON.stringify([movie.pageid || movie.id, season, url?.href])
    const curated = guideLink(movie, season)
    if (url && !(commentsFor && curated?.url.endsWith('/comments/' + commentsFor + '/'))) {
      try {
        // Keep the validated directory so an episode outside the top results
        // can be read without re-querying the archive or widening the season.
        const directory = await cache(key, async () => {
          const primary = threadLinks(
            await archive(url),
            movie,
            season,
            url.searchParams.get('subreddit'),
            dates?.episodes,
            season ? 35 : threadLimit,
          )
          if (primary.length || url.searchParams.get('subreddit') === 'television') return primary
          // Recover titles whose discussions live outside the main community.
          // Keep the release window and validate the title and season again.
          const alternate = new URL(url)
          alternate.searchParams.set('title', words(movie.title))
          if (season) alternate.searchParams.set('subreddit', 'television')
          else alternate.searchParams.delete('subreddit')
          return threadLinks(
            await archive(alternate, 18000),
            movie,
            season,
            alternate.searchParams.get('subreddit'),
            dates?.episodes,
            season ? 35 : threadLimit,
          )
        })
        report.links = dates?.episode
          ? directory.filter((l) => l.episode === dates.episode)
          : directory.slice(0, threadLimit)
      } catch {
        report.unavailable = true
      }
    }
    if (curated)
      report.links = [
        curated,
        ...report.links
          .filter((l) => l.url.toLowerCase() !== curated.url.toLowerCase())
          .slice(0, threadLimit - 1),
      ]
    if (commentsFor === undefined) return report
    // Accept only a thread in this work's own directory. Never search arbitrary
    // posts, subreddits or authors supplied by a browser.
    const link = report.links.find((l) => l.url.endsWith('/comments/' + commentsFor + '/'))
    if (!link) return report.unavailable ? { status: 'unavailable' } : null
    try {
      return await digests(key + link.url, async () => {
        const rows = await collect(commentsFor)
        return summarize(rows, commentsFor, link, movie, season)
      })
    } catch {
      return { status: 'unavailable' }
    }
  }

  // Stream one title-level snapshot as each source finishes. Share both
  // ongoing work and the finished, public summary between viewers.
  const pending = new Map()
  const finished = new Map()
  lookup.overview = async (movie, season, dates, notify, signal) => {
    const scope = [movie.id, movie.pageid, movie.title, movie.year, season, dates?.end]
    const key = JSON.stringify([...scope, dates?.episode])
    const hit = finished.get(key)
    if (hit?.until > Date.now()) return notify(hit.data)
    if (dates?.episode) {
      // Reuse a completed episode from the season's existing sample. Other
      // episodes are looked up in the same validated directory below.
      const seasonKey = JSON.stringify([...scope, null])
      const cachedSeason = finished.get(seasonKey)
      const snapshot =
        cachedSeason?.until > Date.now() ? cachedSeason.data : pending.get(seasonKey)?.last
      const link = snapshot?.links.find((l) => l.episode === dates.episode)
      if (link?.digest?.items?.length) {
        const { items, sampleSize, topics, summary } = link.digest
        return notify({
          links: [link],
          unavailable: false,
          searching: false,
          recap: { items, sampleSize, topics, overview: summary },
        })
      }
    }
    const send = (snapshot) => {
      if (!signal?.aborted) notify(snapshot)
    }
    let job = pending.get(key)
    if (!job) {
      const listeners = new Set()
      job = { listeners }
      pending.set(key, job)
      job.promise = Promise.resolve()
        .then(async () => {
          const batches = new Map()
          const tasks = new Map()
          const links = []
          let unavailable = false,
            searching = true
          let recap
          function update() {
            const snapshot = {
              links: links.map((l) => ({ ...l })),
              unavailable,
              searching,
              recap,
            }
            job.last = snapshot
            for (const listener of listeners) listener(snapshot)
          }
          function start(link) {
            if (tasks.has(link.url)) return
            const thread = link.url.split('/comments/')[1].split('/')[0]
            const info = { ...link, state: 'loading' }
            links.push(info)
            const task = collect(thread)
              .then(async (rows) => {
                const facts = await analyzeThread(rows, thread, link.sub, movie, season, embed)
                // Reuse ranked points for the expanded thread view. A second trip
                // to the archive is only needed if no verified highlight survived.
                const single = combineThreads([facts])
                if (single?.items.length) {
                  // Show a measured pattern in the thread, then its supporting
                  // views. Mention counts do not imply agreement.
                  const [lead, ...related] = single.topics
                  const summary =
                    single.overview ||
                    (lead
                      ? lead.count +
                        ' of the ' +
                        single.sampleSize +
                        ' sampled comments mentioned ' +
                        lead.label +
                        '.' +
                        (related.length
                          ? ' Other recurring topics included ' +
                            new Intl.ListFormat('en').format(
                              related.slice(0, 2).map((t) => t.label + ' (' + t.count + ')'),
                            ) +
                            '.'
                          : '')
                      : undefined)
                  info.digest = {
                    status: 'ready',
                    sampleSize: single.sampleSize,
                    summary,
                    topics: single.topics,
                    items: [...single.items, ...single.more.slice(0, 4)],
                  }
                }
                info.count = facts.length
                info.state = facts.length ? 'ready' : 'insufficient'
                if (facts.length) {
                  batches.set(link.url, facts)
                  recap =
                    batches.size === 1
                      ? single
                      : combineThreads(links.map((l) => batches.get(l.url) || []))
                }
              })
              .catch(() => {
                info.state = 'unavailable'
              })
              .then(update)
            tasks.set(link.url, task)
          }
          // The curated thread is already validated. It doesn't have to wait
          // for the directory to finish or for a slow, unrelated thread.
          const known = guideLink(movie, season)
          if (known) {
            start(known)
            update()
          }
          const report = await lookup(movie, season, dates)
          unavailable = report.unavailable
          searching = false
          for (const link of report.links) start(link)
          update()
          await Promise.all(tasks.values())
          if (!unavailable && !links.some((l) => l.state === 'unavailable')) {
            if (finished.size >= 80) finished.delete(finished.keys().next().value)
            finished.set(key, { data: job.last, until: Date.now() + 15 * 60 * 1000 })
          }
        })
        .finally(() => pending.delete(key))
    }
    job.listeners.add(send)
    const detach = () => job.listeners.delete(send)
    signal?.addEventListener('abort', detach, { once: true })
    try {
      if (job.last) send(job.last)
      await job.promise
    } finally {
      detach()
      signal?.removeEventListener('abort', detach)
    }
  }
  return lookup
}
