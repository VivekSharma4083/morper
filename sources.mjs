import films from './src/films.json' with { type: 'json' }
import { cached, search, article, page } from './engine/library.mjs'
import { prepare, larp, catchup, articleCast, fanNotes } from './engine/generate.mjs'
import {
  searchSeries,
  seriesPage,
  seriesCastTerms,
  discussionDates,
  seriesSetup,
  prepareSeries,
  seasonStory,
  seasonCatchup,
} from './engine/series.mjs'

import { redditRequest, redditEnabled, redditConnection } from './engine/reddit.mjs'
import { installed } from './engine/local-writer.mjs'
import { createMemes } from './engine/memes.mjs'
import { createBuzz } from './engine/buzz.mjs'
import { createThreadIndex } from './engine/thread-index.mjs'
import { createFanStream } from './engine/fan-summary.mjs'
import { summarizeComments } from './engine/comment-digest.mjs'

function isLocal(req) {
  const host = req.headers.host
  return (
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) &&
    !req.headers['x-forwarded-for'] &&
    (!req.headers.origin ||
      req.headers.origin === 'http://' + host ||
      req.headers.origin === 'https://' + host)
  )
}
const allowed = (p) =>
  p &&
  !p.over_18 &&
  !p.removed_by_category &&
  !p.removed &&
  !p.stickied &&
  /^\/r\/\w+\/comments\/[a-z0-9]+\//i.test(p.permalink)
const postText = (s) =>
  typeof s === 'string' && !/^\[(removed|deleted)\]/i.test(s) ? s.slice(0, 1250) : ''
export async function reddit(film, env, discussion = false) {
  if (!redditEnabled(env)) return null
  const query = new URLSearchParams({
    q: '"' + film.title + '" ' + (film.season ? 'season ' + film.season + ' ' : '') + 'discussion',
    sort: 'relevance',
    limit: '12',
    type: 'link',
    raw_json: '1',
  })
  const result = await redditRequest('search?' + query, env)
  const posts = result.data.children
    .map((c) => c.data)
    .filter(
      (p) =>
        allowed(p) &&
        p.title.toLowerCase().includes(film.title.toLowerCase()) &&
        (!film.year ||
          !p.created_utc ||
          new Date(p.created_utc * 1000).getUTCFullYear() >= Number(film.year) - 1),
    )
    .sort((a, b) => postScore(b, film) - postScore(a, film))
    .slice(0, 4)
    .map((p) => ({
      title: p.title,
      url: 'https://www.reddit.com' + p.permalink,
      sub: p.subreddit,
      ...(discussion ? { text: postText(p.selftext) } : {}),
    }))
  if (discussion && posts.length) {
    const id = posts[0].url.split('/comments/')[1].split('/')[0]
    const comments = await redditRequest(
      'comments/' + id + '?sort=top&limit=10&depth=1&raw_json=1',
      env,
    ).catch(() => null)
    for (const c of comments?.[1]?.data?.children || []) {
      const p = c.data
      if (c.kind === 't1' && allowed(p) && postText(p.body) && p.author !== 'AutoModerator')
        posts.push({
          title: 'Discussion reply',
          url: 'https://www.reddit.com' + p.permalink,
          sub: p.subreddit,
          text: postText(p.body),
        })
    }
  }
  return posts
}
function postScore(post, film) {
  return (
    (/official discussion/i.test(post.title) ? 4 : 0) +
    (post.subreddit === 'movies' ? 2 : 0) +
    (film.year && post.title.includes(String(film.year)) ? 3 : 0)
  )
}

export function api(env, { embed } = {}) {
  const cache = cached(40, 1800000)
  const buzz = createBuzz(env)
  const memes = createMemes(env)
  const threadIndex = createThreadIndex(
    fetch,
    env.MORPER_LOCAL_WRITER === 'off'
      ? (...args) => summarizeComments(...args, { write: async () => null })
      : summarizeComments,
    embed,
  )
  const fanStream = createFanStream(
    threadIndex,
    buzz,
    env.MORPER_LOCAL_WRITER === 'off' ? null : undefined,
  )
  const connection = env.MORPER_PUBLIC === '1' ? { current: () => ({}) } : redditConnection(env)
  return async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    const q = (searchParams.get('q') || '').trim().slice(0, 100)
    const id = searchParams.get('id') || ''
    const film = films.find((f) => f.id === id)
    const series = searchParams.get('kind') === 'series'
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    const send = (data, status = 200) => {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    try {
      if (pathname === '/buzz' || pathname === '/memes' || pathname === '/threads') {
        if (
          req.method !== 'POST' ||
          req.headers['x-morper'] !== 'guide' ||
          (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
        )
          return send(null, 403)
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 300) return send(null, 413)
        }
        const { mode, season, episode, summarize, explain, commentsFor, overview, combined } =
          JSON.parse(body)
        if (combined !== undefined && (combined !== true || overview !== true || episode !== undefined))
          return send(null, 400)
        if (
          episode !== undefined &&
          (pathname !== '/threads' || !season || !Number.isInteger(episode) || episode < 1)
        )
          return send(null, 400)
        if (
          overview !== undefined &&
          (overview !== true || pathname !== '/threads' || commentsFor !== undefined)
        )
          return send(null, 400)
        if (mode !== 'larp' || (!film && !/^[ws]\d{1,10}$/.test(id))) return send(null, 400)
        if (
          commentsFor !== undefined &&
          (pathname !== '/threads' ||
            typeof commentsFor !== 'string' ||
            !/^[a-z0-9]{4,12}$/.test(commentsFor))
        )
          return send(null, 400)
        let title = film
        if (id.startsWith('s') && !film) {
          if (!Number.isInteger(season) || season < 1) return send(null, 400)
          const data = await seriesSetup(id.slice(1))
          if (!data.seasons.some((s) => s.number === season)) return send(null, 400)
          title = data.movie
          if (pathname === '/memes') Object.assign(title, await seriesCastTerms(id.slice(1), season))
        } else {
          if (season !== undefined) return send(null, 400)
          title ??= await page(id.slice(1))
          if (!film && (pathname === '/memes' || (pathname === '/threads' && commentsFor))) {
            const source = await article(title.pageid).catch(() => null)
            if (source) {
              const cast = articleCast(source.cast).slice(0, 12)
              title = {
                ...title,
                plot: source.plot || source.lead,
                credits: cast,
                characters: cast.map((c) => c.name),
                premise: cast
                  .slice(0, 2)
                  .map((c) => c.actor + ' plays ' + c.name + '.')
                  .join(' '),
                castTerms: cast.flatMap((c) => [c.name, c.actor]),
              }
            }
          }
        }
        if (res.destroyed) return
        if (pathname === '/threads') {
          const dates = season ? await discussionDates(id.slice(1), season) : undefined
          if (episode !== undefined) {
            if (!dates?.episodes.includes(episode)) return send(null, 400)
            dates.episode = episode
          }
          if (season && (commentsFor || overview))
            title = { ...title, characters: (await seriesCastTerms(id.slice(1), season)).characters }
          if (overview) {
            const abort = new AbortController()
            res.once('close', () => abort.abort())
            res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
            res.setHeader('X-Accel-Buffering', 'no')
            res.flushHeaders?.()
            try {
              const read = combined ? fanStream : threadIndex.overview
              await read(
                title,
                season,
                dates,
                (snapshot) => {
                  if (!res.destroyed) res.write(JSON.stringify(snapshot) + '\n')
                },
                abort.signal,
              )
            } catch {
              if (!res.destroyed) res.write(JSON.stringify({ error: true }) + '\n')
            }
            if (!res.destroyed) res.end()
            return
          }
          const result = await threadIndex(title, season, dates, commentsFor)
          if (!res.destroyed) return send(result, result ? 200 : 400)
          return
        }
        if (pathname === '/memes') {
          if (
            explain !== undefined &&
            (typeof explain !== 'string' || !/^(img|mg)-[a-z0-9-]{1,50}$/i.test(explain))
          )
            return send(null, 400)
          const abort = new AbortController()
          res.once?.('close', () => abort.abort())
          const gallery = await memes(title, season, explain, abort.signal)
          if (res.destroyed) return
          return send(gallery, gallery ? 200 : 400)
        }
        return send(await buzz(title, season, summarize === true))
      }
      if (pathname === '/connections') {
        if (env.MORPER_PUBLIC === '1' || !isLocal(req)) return send(null, 403)
        const writer =
          env.MORPER_AI_URL && env.MORPER_AI_MODEL
            ? 'Custom writer'
            : installed() && env.MORPER_LOCAL_WRITER !== 'off'
              ? 'LFM2.5 1.2B'
              : 'MiniLM'
        if (req.method === 'GET') return send({ ...connection.status(), writer })
        if (req.method !== 'POST' || !req.headers.origin || req.headers['x-morper'] !== 'connections')
          return send(null, 403)
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 2048) return send(null, 413)
        }
        try {
          return send({ ...(await connection.update(JSON.parse(body))), writer })
        } catch (error) {
          const code = ['invalid', 'form', 'denied', 'missing', 'limited'].includes(error.code)
            ? error.code
            : 'offline'
          return send({ ...connection.status(), writer, code }, 400)
        }
      }
      if (req.method === 'GET') {
        if (pathname === '/series' && /^\d{1,10}$/.test(id)) return send(await seriesPage(id))
        if (pathname === '/search' && q) {
          if (series) return send(await searchSeries(q))
          const [movies, shows] = await Promise.allSettled([search(q), searchSeries(q)])
          if (movies.status === 'rejected' && shows.status === 'rejected') throw movies.reason
          const hits = [...(movies.value || []), ...(shows.value || [])]
          const score = (f) =>
            f.title.toLowerCase() === q.toLowerCase()
              ? 0
              : f.title.toLowerCase().startsWith(q.toLowerCase())
                ? 1
                : 2
          return send(hits.sort((a, b) => score(a) - score(b)))
        }
        if (pathname === '/article' && (film || /^\d{1,10}$/.test(id)))
          return send(await article(film?.wiki ?? Number(id)))
        if (pathname === '/reddit' && film) {
          const posts = await reddit(film, connection.current(), true)
          return send(posts?.length ? await fanNotes({ culture: '', reception: '' }, posts) : [])
        }
        if (pathname === '/movie' && /^\d{1,10}$/.test(id)) return send(await page(id))
      }
      if (
        req.method === 'POST' &&
        pathname === '/guide' &&
        /^\d{1,10}$/.test(id) &&
        req.headers['x-morper'] === 'guide' &&
        (!req.headers.origin || new URL(req.headers.origin).host === req.headers.host)
      ) {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (body.length > 8192) return send(null, 413)
        }
        const { mode, level, spoilers, seen, setup, discussion, season, episode } = JSON.parse(body)
        if (!['larp', 'catch'].includes(mode)) return send(null, 400)
        if (series && setup) return send(await seriesSetup(id))
        const prepared = series
          ? await prepareSeries(id, mode, season, episode)
          : await prepare(id, mode)
        const cacheKey = series ? 'series:' + id + ':' + season + ':' + episode : id
        if (setup) return send(prepared)
        if (![0, 1, 2].includes(level) || typeof spoilers !== 'boolean' || !Array.isArray(seen))
          return send(null, 400)
        if (mode === 'larp') {
          if (!spoilers) return send(null, 400)
          const posts = level
            ? (await reddit(
                series ? { ...prepared.movie, season } : prepared.movie,
                connection.current(),
                true,
              ).catch(() => null)) || []
            : []
          if (level && typeof discussion === 'string' && discussion.trim().length >= 24) {
            posts.unshift({
              title: 'Pasted discussion',
              text: discussion.trim().slice(0, 3500),
              url: 'provided',
              sub: 'provided',
            })
          }
          const generate = () =>
            series ? seasonStory(prepared, level, posts, env) : larp(prepared.movie, level, posts, env)
          // Never persist Reddit content. Regenerate on each approved request.
          return send(
            posts?.length ? await generate() : await cache('larp:' + cacheKey + ':' + level, generate),
          )
        }
        const watched = prepared.titles
          .map((t) => t.title + ' (' + t.year + ')')
          .filter((s) => seen.includes(s))
        return send(
          await cache(JSON.stringify([mode, cacheKey, level, spoilers, watched]), () =>
            (series ? seasonCatchup : catchup)(prepared, level, spoilers, watched, env),
          ),
        )
      }
      send(null, 400)
    } catch (e) {
      const busy = e.message === 'Source cooling down'
      send(
        {
          error: busy
            ? 'Source rate limit reached. Please try again in a minute.'
            : 'Could not load enough source data. Please retry.',
        },
        busy ? 429 : 502,
      )
    }
  }
}
