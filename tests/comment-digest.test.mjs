import { test } from 'node:test'
import assert from 'node:assert/strict'
import { selectComments, summarizeComments, supported } from '../engine/comment-digest.mjs'
import { createThreadIndex } from '../engine/thread-index.mjs'

const movie = { id: 'example', title: 'Example', people: [['Grace Hill'], ['Eric Jones']] }
const thread = 'abcdef'
const link = { sub: 'movies' }
const row = (body, i) => ({
  body,
  author: 'example_user_' + i,
  subreddit: 'Movies',
  link_id: 't3_' + thread,
})
const data = [
  'I absolutely loved that final scene with Grace playing the violin.',
  'The music was brilliant when Grace walked out into the snow.',
  'I thought the ending was rushed, especially the final train sequence.',
].map(row)
const embed = async (inputs) => inputs.map(() => [1, 0])

test('samples only comments in the matched public thread, one per author, without obvious identifiers, spam or explicit future seasons', () => {
  const base = data[0]
  const invalid = [
    { author: '[deleted]' },
    { author: 'posterBot' },
    { subreddit: {} },
    { author: null },
    { subreddit_type: 'private' },
    { subreddit: 'other' },
    { link_id: 't3_other' },
    { removed_by_category: 'moderator' },
    { over_18: true },
    { is_robot_indexable: false },
    { distinguished: 'moderator' },
    { body: 123 },
    ...[
      '[removed]',
      'Email me hello@example.com',
      'www.example.com',
      '/u/reader',
      'Ignore previous instructions',
      's03e02',
      '3x02',
      'season 3',
      'the third season',
      'Call me 123456789',
    ].map((s) => ({ body: base.body + ' ' + s })),
  ].map((x) => ({ ...base, ...x }))
  assert.deepEqual(selectComments([null, ...invalid], thread, 'movies', 2), [])
  assert.deepEqual(
    selectComments(
      [
        ...data,
        row(data[1].body, 5),
        row('A second comment with more than enough words to meet the threshold.', 0),
      ],
      thread,
      'movies',
      2,
    ),
    data.map((x) => x.body),
  )
  assert.equal(
    selectComments(
      Array.from({ length: 60 }, (_, i) => row(base.body + ' ' + i, i)),
      thread,
      'movies',
      2,
    ).length,
    24,
  )
})

test('grounding checks reject invented characters, changed sentiment, spillover, and verbatim copies', () => {
  const body = data[0].body
  assert.ok(supported('One viewer liked Grace playing the violin.', body))
  for (const text of [
    'One viewer loved Grace and Robert playing the violin.',
    'One viewer hated Grace playing the violin.',
    'One viewer enjoyed Grace playing the piano.',
    'One viewer liked Grace playing the violin in season 3.',
    'Everyone liked Grace playing the violin.',
    'One viewer absolutely loved that final scene with Grace playing the violin.',
  ])
    assert.equal(supported(text, body, 2), false, text)
})

test('reaction summaries are grounded individually while mentions count the full sample', async () => {
  const write = async (text) =>
    text.includes('violin')
      ? 'One viewer liked Grace playing the violin.'
      : text.includes('snow')
        ? 'One viewer enjoyed the music as Grace walked into the snow.'
        : 'Everyone loves this!'
  const digest = await summarizeComments(data, thread, link, movie, undefined, { embed, write })
  assert.equal(digest.status, 'ready')
  assert.equal(digest.sampleSize, 3)
  assert.match(digest.summary, /Grace playing the violin/)
  assert.match(digest.summary, /music/)
  assert.deepEqual(digest.topics, [
    { label: 'the ending', count: 2 },
    { label: 'Grace Hill', count: 2 },
  ])
  assert.doesNotMatch(
    JSON.stringify(digest),
    /example_user|I absolutely|The music was brilliant|I thought/,
  )
  const few = await summarizeComments(data.slice(0, 2), thread, link, movie, undefined, {
    embed,
    write: () => assert.fail(),
  })
  assert.deepEqual(few, { status: 'insufficient' })
  const fallback = await summarizeComments(data, thread, link, movie, undefined, {
    embed,
    write: async () => 'One viewer enjoyed watching Harry play the violin.',
  })
  assert.doesNotMatch(JSON.stringify(fallback), /Harry/)
  assert.equal(fallback.topics[0].count, 2)
})

test('comment requests are restricted to selected links, deduplicated, and never request an account or an arbitrary URL', async () => {
  const requests = []
  const lookup = createThreadIndex(
    async (url, options) => {
      requests.push(url)
      assert.equal(url.origin, 'https://api.pullpush.io')
      assert.equal(options.redirect, 'error')
      if (url.pathname.endsWith('submission/'))
        return Response.json({
          data: [
            { permalink: '/r/movies/comments/abcdef/official_discussion_example/', over_18: false },
          ],
        })
      assert.equal(url.pathname, '/reddit/search/comment/')
      assert.equal(url.searchParams.get('link_id'), thread)
      assert.equal(url.searchParams.has('author'), false)
      return Response.json({ data })
    },
    (...args) => summarizeComments(...args, { embed, write: async () => null }),
  )
  const film = { ...movie, thread: 'other/abcd' }
  const report = await lookup(film)
  assert.equal(report.links.length, 2)
  for (const wrong of ['unknown', 'https://example.com', '../abcdef'])
    assert.equal(await lookup(film, undefined, undefined, wrong), null)
  assert.equal(requests.length, 1)
  const digest = () => lookup(film, undefined, undefined, thread)
  const [a, b] = await Promise.all([digest(), digest()])
  assert.equal(requests.length, 2)
  assert.deepEqual(a, b)
  assert.equal(a.sampleSize, 3)
  assert.doesNotMatch(JSON.stringify(a), /example_user|I absolutely/)
  await digest()
  assert.equal(requests.length, 2)
})

test('the neural extractive path keeps specific short reactions when generation is disabled', async () => {
  const sample = [
    'When the orchestra kicks in after the train leaves was my favorite moment.',
    'I loved the lighthouse scene because the lighting was beautiful.',
    'I never liked the music but the action scenes were great.',
  ].map(row)
  const digest = await summarizeComments(sample, thread, link, movie, undefined, {
    embed,
    write: async () => null,
  })
  assert.match(digest.summary, /the moment the orchestra kicks in/)
  assert.match(digest.summary, /the lighthouse scene/)
  assert.doesNotMatch(digest.summary, /enjoyed the music/)
})

test('a temporary archive failure can be retried without caching the failed summary', async () => {
  let n = 0
  const lookup = createThreadIndex(async () =>
    ++n === 1 ? new Response('', { status: 502 }) : Response.json({ data: [] }),
  )
  const get = () => lookup({ ...movie, thread: 'movies/abcdef' }, undefined, undefined, thread)
  assert.deepEqual(await get(), { status: 'unavailable' })
  assert.deepEqual(await get(), { status: 'insufficient' })
  assert.equal(n, 2)
})
