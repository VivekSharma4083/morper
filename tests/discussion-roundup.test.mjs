import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyzeThread, combineThreads } from '../engine/discussion-roundup.mjs'
import { createThreadIndex } from '../engine/thread-index.mjs'
import { api } from '../sources.mjs'
import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'

const embed = async (strings) => strings.map(() => [1, 0])
const movie = { id: 'sample', title: 'Moon Express', characters: ['Grace Jones', 'Walter Bloom'] }
const rows = (id, texts) =>
  texts.map((body, i) => ({
    id: 'comm' + i,
    body,
    author: 'private_author_' + i,
    subreddit: 'movies',
    link_id: 't3_' + id,
  }))
async function facts(id, texts, season) {
  return analyzeThread(rows(id, texts), id, 'movies', movie, season, embed)
}
const a = [
  'I loved the ending because the train finally stops at the island.',
  'My theory is that Walter hid the ticket inside the silver clock.',
  'I laughed when Grace tried to pay the conductor in seashells.',
  'Walter and Grace should have used the red train in season 4 instead.',
]
const b = [
  'I hated the ending because the train should have gone home instead.',
  'I suspect Walter hid the ticket inside the silver clock.',
  'Grace trying to pay in seashells was absolutely hilarious!',
  a[2],
]
test('combines different sides, repeats and source coverage without counting a cross-post twice', async () => {
  const recap = combineThreads([await facts('aaaaa', a, 2), await facts('bbbbb', b, 2)])
  assert.equal(recap.sampleSize, 6)
  const get = (kind) => recap.items.find((x) => x.kind === kind)
  assert.equal(get('debate').points.length, 2)
  assert.deepEqual(new Set(get('debate').threads), new Set(['aaaaa', 'bbbbb']))
  assert.match(JSON.stringify(get('debate')), /island/)
  assert.match(JSON.stringify(get('debate')), /gone home/)
  assert.equal(get('theory').count, 2)
  assert.deepEqual(get('theory').threads, ['aaaaa', 'bbbbb'])
  assert.match(get('theory').points[0].text, /Walter hid the ticket/)
  assert.match(get('joke').points[0].text, /seashells/)
  assert.doesNotMatch(JSON.stringify(recap), /private_author|season 4|t3_|vector|unanimous/)
  assert.ok(a.concat(b).every((s) => !JSON.stringify(recap).includes(s)))
})
test('questions pair with actual replies and never with a different thread', async () => {
  const data = rows('abcde', [
    'I have an issue with the last act. Why did Walter break the clock?',
    'Walter did it because the clock was actually a bomb. The letter explains it.',
    'Grace was a lot more interesting in the later scenes.',
  ])
  data[1].parent_id = 't1_comm0'
  const single = await analyzeThread(data, 'abcde', 'movies', movie, undefined, embed)
  const recap = combineThreads([single])
  const item = recap.items.find((i) => i.kind === 'question')
  assert.equal(item.points.length, 2)
  assert.match(item.points[0].text, /Why did Walter/)
  assert.match(item.points[1].text, /bomb/)
  single[1].thread = 'different'
  assert.equal(combineThreads([single]).items.find((i) => i.kind === 'question').points.length, 1)
})
test('a challenge and a reply that gives an opposing view can form a debate', async () => {
  const data = rows('abcde', [
    'Did anyone else think the clock scene was rushed and out of place?',
    'I disagree because the countdown was a brilliant way to finish. The timing sold it.',
    'There is a single detail I keep missing. Does that sound right to anyone else?',
  ])
  data[1].parent_id = 't1_comm0'
  const result = combineThreads([await analyzeThread(data, 'abcde', 'movies', movie, undefined, embed)])
  assert.equal(result.items[0].kind, 'debate')
  assert.equal(result.items[0].points.length, 2)
  assert.doesNotMatch(JSON.stringify(result), /sound right/)
})
test('generic humor, cast rankings and unrelated opinions never manufacture a joke, theory or debate', async () => {
  const result = combineThreads([
    await facts('abcde', [
      'The show stays funny after the first few episodes. Watch the next one.',
      'This character is probably number one for me. I am a fan.',
      'I loved the costumes because of all the bright colors.',
      'I hated the music because of the screechy violins.',
      'The acting was excellent. It felt natural in the last act.',
    ]),
  ])
  assert.ok(result.items.every((i) => i.kind === 'reaction'))
  assert.equal(combineThreads([await facts('abcde', a.slice(0, 2))]), undefined)
})
test('overlaps discovery and comments, streams partial results, coalesces simultaneous requests and caches only final recaps', async () => {
  const gates = [Promise.withResolvers(), Promise.withResolvers(), Promise.withResolvers()]
  const calls = []
  const film = { ...movie, thread: 'movies/aaaaa' }
  const lookup = createThreadIndex(
    async (url) => {
      const id = url.searchParams.get('link_id')
      calls.push(id)
      if (!id) {
        await gates[0].promise
        return Response.json({
          data: [
            { permalink: '/r/movies/comments/bbbbb/moon_express_official_discussion/', over_18: false },
          ],
        })
      }
      await gates[id === 'aaaaa' ? 1 : 2].promise
      return Response.json({ data: rows(id, id === 'aaaaa' ? a : b) })
    },
    undefined,
    embed,
  )
  const snapshots = [],
    other = []
  const first = lookup.overview(film, undefined, undefined, (s) => snapshots.push(s))
  const second = lookup.overview(film, undefined, undefined, (s) => other.push(s))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(new Set(calls), new Set(['aaaaa', null]))
  gates[0].resolve()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(calls.at(-1), 'bbbbb')
  gates[2].resolve()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(snapshots.at(-1).recap.sampleSize, 4)
  assert.equal(snapshots.at(-1).links[0].state, 'loading')
  gates[1].resolve()
  await Promise.all([first, second])
  assert.deepEqual(snapshots.at(-1), other.at(-1))
  assert.equal(snapshots.at(-1).recap.sampleSize, 7)
  const digest = snapshots.at(-1).links[0].digest
  assert.equal(digest.status, 'ready')
  assert.match(digest.summary, /comments mentioned/)
  assert.equal(digest.items.length >= 2, true)
  assert.ok(digest.items.every((item) => item.threads.every((id) => id === 'aaaaa')))
  assert.doesNotMatch(JSON.stringify(digest), /private_author|t3_|vector/)
  const warm = []
  await lookup.overview(film, undefined, undefined, (s) => warm.push(s))
  assert.deepEqual(warm, [snapshots.at(-1)])
  assert.equal(calls.length, 3)
})
test('the streaming route rejects Catch-up and arbitrary thread IDs and keeps successful samples after a partial failure', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls++
    const id = url.searchParams.get('link_id')
    if (!id)
      return Response.json({
        data: [
          {
            permalink: '/r/movies/comments/bbbbb/avengers_endgame_official_discussion/',
            over_18: false,
          },
        ],
      })
    if (id === 'bbbbb') return new Response('', { status: 502 })
    return Response.json({ data: rows(id, a) })
  })
  const app = api({ MORPER_PUBLIC: '1' }, { embed })
  async function get(body) {
    const req = Object.assign(Readable.from([JSON.stringify(body)]), {
      method: 'POST',
      url: '/threads?id=endgame',
      headers: { host: 'test', origin: 'https://test', 'x-morper': 'guide' },
    })
    let content = ''
    const res = Object.assign(new EventEmitter(), {
      setHeader() {},
      write(chunk) {
        content += chunk
      },
      end() {},
    })
    await app(req, res)
    return {
      code: res.statusCode,
      lines: content
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((x) => JSON.parse(x)),
    }
  }
  assert.equal((await get({ mode: 'catch', overview: true })).code, 400)
  assert.equal((await get({ mode: 'larp', overview: true, commentsFor: 'bbbbb' })).code, 400)
  assert.equal(calls, 0)
  const { lines } = await get({ mode: 'larp', overview: true })
  assert.equal(lines.at(-1).recap.sampleSize, 4)
  assert.equal(lines.at(-1).links[1].state, 'unavailable')
  assert.ok(lines.length > 1)
  assert.doesNotMatch(JSON.stringify(lines), /private_author/)
})
