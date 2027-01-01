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

test('an episode outside the top results can be read inline from the validated season directory', async () => {
  const sub = 'brooklynninenine'
  const posts = [1, 2, 3, 4, 5, 6].map((n) => entry('s02e0' + n + '_discussion', sub, 'ep00' + n))
  const calls = []
  const index = createThreadIndex(
    async (url) => {
      const id = url.searchParams.get('link_id')
      calls.push(id)
      if (!id) return Response.json({ data: posts })
      return Response.json({
        data: [
          'I loved the ending because the team arrived in time.',
          'I disliked the ending because the villain arrived too early.',
          'My theory is that the driver hid the clock inside the train.',
        ].map((body, i) => ({
          id: 'cmt0' + i,
          body,
          subreddit: sub,
          author: 'anonymous' + i,
          link_id: 't3_' + id,
        })),
      })
    },
    undefined,
    async (texts) => texts.map(() => [1, 0]),
  )
  const dates = { episodes: [1, 2, 3, 4, 5, 6], start: 1000000, end: 2000000 }
  let snapshot
  const read = async (episode) => {
    await index.overview(show, 2, { ...dates, episode }, (data) => {
      snapshot = data
    })
    return snapshot
  }
  const season = await read()
  assert.deepEqual(
    season.links.map((l) => l.episode),
    [1, 6, 2, 3, 4],
  )
  assert.equal(season.links[0].digest.status, 'ready')
  const first = await read(1)
  assert.equal(first.recap.sampleSize, 3)
  assert.deepEqual(
    first.links.map((l) => l.episode),
    [1],
  )
  assert.equal(calls.length, 6)
  const fifth = await read(5)
  assert.equal(fifth.recap.sampleSize, 3)
  assert.deepEqual(
    fifth.links.map((l) => l.episode),
    [5],
  )
  assert.deepEqual(calls.slice(6), ['ep005'])
  assert.doesNotMatch(JSON.stringify(fifth), /ep001|anonymous/)
  assert.equal(await index(show, 2, { ...dates, episode: 5 }, 'ep001'), null)
  assert.equal(calls.length, 7)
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
  assert.equal(calls, 2)
})

test('empty film directory falls back to vetted communities with unique, title-matched posts', async () => {
  const index = createThreadIndex(async (url) =>
    Response.json({
      data: url.searchParams.has('subreddit')
        ? []
        : [
            entry('the_matrix_theory', 'fantheories', 'abc12'),
            entry('the_matrix_review', 'truefilm', 'def34'),
            entry('the_matrix_theory', 'fantheories', 'abc12'),
            entry('the_matrix_review', 'unrelated', 'ghi56'),
            entry('another_film_review', 'movies', 'xyz78'),
          ],
    }),
  )
  const result = await index(film)
  assert.deepEqual(
    result.links.map((t) => t.sub),
    ['fantheories', 'truefilm'],
  )
})
