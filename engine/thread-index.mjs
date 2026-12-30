import { cached } from './library.mjs'
import { readLimited } from './meme-discovery.mjs'
import { summarizeComments } from './comment-digest.mjs'

// Discovery and comment retrieval both use PullPush, an independent archive.
// Keep account details and original comments out of the responses and caches.
const base = 'https://api.pullpush.io/reddit/search/submission/'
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
const validSub = /^[a-z0-9_]{3,21}$/

export function threadSearch(movie, season, dates) {
  const title = words(movie.title)
  if (!title || title.length > 105) return
  const sub = season ? community.get(movie.pageid) || title.replaceAll(' ', '') : 'movies'
  const general = season && !validSub.test(sub)
  const url = new URL(base)
  const params = new URLSearchParams({
    subreddit: general ? 'television' : sub,
    title: season && !general ? 'discussion' : '"' + title + '"',
    size: '35',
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

export function threadLinks(items, movie, season, sub, episodes = []) {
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
    if (!match || match[1].toLowerCase() !== sub) continue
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
    const url = 'https://www.reddit.com/r/' + sub + '/comments/' + id + '/'
    links.push({ label, url, sub, episode, score })
  }
  const chosen = []
  for (const { score, ...candidate } of links.sort((a, b) => b.score - a.score)) {
    if (chosen.some((p) => p.label === candidate.label || p.url === candidate.url)) continue
    chosen.push(candidate)
    if (chosen.length === 3) break
  }
  return chosen
}

export function createThreadIndex(get = fetch, summarize = summarizeComments) {
  const cache = cached(80, 30 * 60 * 1000)
  const digests = cached(100, 5 * 60 * 1000)
  let pause = 0,
    active = 0

  // Share concurrency and rate limits between discovery and comment samples.
  async function archive(url) {
    if (Date.now() < pause || active >= 3) throw Error('Archive busy')
    active++
    try {
      const res = await get(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(45000),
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
      active--
    }
  }
  return async function lookup(movie, season, dates, commentsFor) {
    const url = threadSearch(movie, season, dates)
    const report = { links: [], unavailable: false }
    const key = JSON.stringify([movie.pageid || movie.id, season, url?.href])
    const curated =
      !season && /^[\w]{3,21}\/[a-z0-9]{4,12}$/i.test(movie.thread || '')
        ? movie.thread.split('/')
        : null
    if (url && !(commentsFor && commentsFor === curated?.[1])) {
      try {
        report.links = await cache(key, async () =>
          threadLinks(
            await archive(url),
            movie,
            season,
            url.searchParams.get('subreddit'),
            dates?.episodes,
          ),
        )
      } catch {
        report.unavailable = true
      }
    }
    if (curated && !report.links.some((l) => l.url.endsWith('/comments/' + curated[1] + '/'))) {
      const [sub, id] = curated
      report.links = [
        {
          sub,
          url: 'https://www.reddit.com/r/' + sub + '/comments/' + id + '/',
          label: 'From the guide',
          curated: true,
        },
        ...report.links.slice(0, 2),
      ]
    }
    if (commentsFor === undefined) return report
    // Accept only a thread in this work's own directory. Never search arbitrary
    // posts, subreddits or authors supplied by a browser.
    const link = report.links.find((l) => l.url.endsWith('/comments/' + commentsFor + '/'))
    if (!link) return report.unavailable ? { status: 'unavailable' } : null
    try {
      return await digests(key + link.url, async () => {
        const comments = new URL('https://api.pullpush.io/reddit/search/comment/')
        // Thread IDs are unique. Validate the subreddit on returned rows instead
        // of adding a large community filter to the archive's query.
        comments.search = new URLSearchParams({
          link_id: commentsFor,
          size: '35',
          sort_type: 'score',
          sort: 'desc',
        })
        const rows = await archive(comments)
        return summarize(rows, commentsFor, link, movie, season)
      })
    } catch {
      return { status: 'unavailable' }
    }
  }
}
