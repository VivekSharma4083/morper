import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createThreadIndex, threadLinks, threadSearch } from '../engine/thread-index.mjs'
import { api } from '../sources.mjs'

const film = { title: 'The Matrix', year: '1999' }
const show = { title: 'Brooklyn Nine-Nine', pageid: 49, kind: 'series' }
const entry = (slug, sub = 'movies', id = 'abcdef') => ({
  permalink: '/r/' + sub + '/comments/' + id + '/' + slug + '/',
  over_18: false,
  author: 'PRIVATE_USER',
  selftext: 'PRIVATE_TEXT',
})

test('thread results are public permalinks without any raw post, user or comment data', async () => {
  const post = entry('official_discussion_the_matrix')
  const items = [
    post,
    post,
    entry('official_discussion_the_matrix_2025', 'movies', 'ddddde'),
    entry('official_discussion_the_matrix', 'unrelated'),
    entry('another_movie_ending'),
    { ...post, permalink: 'https://example.org/r/movies/comments/abcd/spam/' },
    { ...entry('the_matrix_theories'), over_18: true },
    { ...entry('the_matrix_review'), removed_by_category: 'moderator' },
    { ...entry('the_matrix_ending'), selftext: '[removed]' },
  ]
  const links = threadLinks(items, film, undefined, 'movies')
  assert.deepEqual(links, [
    {
      url: 'https://www.reddit.com/r/movies/comments/abcdef/',
      sub: 'movies',
      label: 'Official discussion',
      episode: undefined,
    },
  ])
  assert.doesNotMatch(JSON.stringify(links), /PRIVATE/)
  let calls = 0
  const search = createThreadIndex(async (url) => {
    calls++
    assert.equal(url.origin, 'https://api.pullpush.io')
    assert.equal(url.searchParams.get('subreddit'), 'movies')
    return Response.json({ data: items })
  })
  await Promise.all([search(film), search(film)])
  assert.equal(calls, 1)
})

test('episode links require the right season and an aired episode from the show community', () => {
  const params = threadSearch(show, 2, { start: 1000000, end: 2000000 }).searchParams
  assert.ok(Number(params.get('after')) < 1000000)
  const sub = params.get('subreddit')
  const posts = [
    'episode_discussion_s02e01_test',
    's03e04_discussion',
    'season_2_episode_13_discussion',
    '2x02_discussion',
    'season_2_and_season_4_discussion',
    'episode_3_discussion',
  ].map((s, i) => entry(s, sub, 'abcde' + i))
  assert.deepEqual(
    threadLinks(posts, show, 2, sub, [1, 2]).map((l) => l.episode),
    [1, 2],
  )
})

test('rate limits pause lookups and use an explicitly labeled guide link', async () => {
  let calls = 0
  const search = createThreadIndex(async () => {
    calls++
    return new Response('', { status: 429, headers: { 'retry-after': '20' } })
  })
  const report = await search({ ...film, thread: 'movies/abcd' })
  assert.ok(report.unavailable && report.links[0].curated)
  assert.equal((await search(show, 2)).links.length, 0)
  assert.equal(calls, 1)
})

test('Catch-up, unknown titles and foreign origins never contact the archive', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return Response.json({ data: [] })
  })
  const app = api({ MORPER_PUBLIC: '1' })
  async function status(id, mode, origin = 'https://morper.test', commentsFor) {
    const req = Object.assign(Readable.from([JSON.stringify({ mode, commentsFor })]), {
      method: 'POST',
      url: '/threads?id=' + id,
      headers: { host: 'morper.test', origin, 'x-morper': 'guide' },
    })
    const res = { setHeader() {}, end() {} }
    await app(req, res)
    return res.statusCode
  }
  assert.equal(await status('endgame', 'catch'), 400)
  assert.equal(await status('unknown', 'larp'), 400)
  assert.equal(await status('endgame', 'larp', 'https://example.net'), 403)
  assert.equal(await status('endgame', 'larp', undefined, 'https://example.net/'), 400)
  assert.equal(await status('endgame', 'catch', undefined, 'bgnl7y'), 400)
  assert.equal(calls, 0)
  assert.equal(await status('endgame', 'larp'), 200)
  assert.equal(calls, 1)
})
