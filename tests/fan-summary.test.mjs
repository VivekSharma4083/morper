import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSummary, createFanStream, supportedLead } from '../engine/fan-summary.mjs'
import { createThreadIndex } from '../engine/thread-index.mjs'
import { rankEvidence } from '../engine/buzz.mjs'
import { indexed } from '../engine/encoder.mjs'

const movie = { title: 'Moon Express', id: 'test', year: '2020', thread: 'movies/first' }
const notes = [
  'I loved the ending because the train finally stops at the island.',
  'My theory is that Walter hid the ticket inside the silver clock.',
  'I laughed when Grace tried to pay the conductor in seashells.',
]
const replies = [
  'I hated the ending because the train should have gone home instead.',
  'I suspect Walter hid the ticket inside the silver clock.',
  notes[2],
]
const embed = async (texts) => texts.map(() => [1, 0])
const card = {
  category: 'discussion',
  headline: 'Why does Walter hide the ticket?',
  text: 'The silver clock protects the ticket from the conductor until the train reaches the island.',
  source: { site: 'Movies & TV Stack Exchange', url: 'https://movies.stackexchange.com/a/12' },
  questionSource: {
    site: 'Movies & TV Stack Exchange',
    url: 'https://movies.stackexchange.com/questions/11',
  },
  quality: 1,
}
const tick = () => new Promise((resolve) => setImmediate(resolve))
function archive(gate, fail = false) {
  const calls = []
  const index = createThreadIndex(
    async (url) => {
      const thread = url.searchParams.get('link_id')
      calls.push(thread)
      if (!thread)
        return Response.json({
          data: [
            { permalink: '/r/movies/comments/second/official_discussion_moon_express/', over_18: false },
            {
              permalink: '/r/movies/comments/third/official_discussion_moon_express_rewatch/',
              over_18: false,
            },
          ],
        })
      if (thread === 'third') return Response.json({ data: [] })
      if (thread === 'second') {
        await gate.promise
        if (fail) return new Response('', { status: 502 })
      }
      return Response.json({
        data: (thread === 'first' ? notes : replies).map((body, i) => ({
          id: 'comm' + i,
          link_id: 't3_' + thread,
          subreddit: 'movies',
          author: 'private' + i,
          body,
        })),
      })
    },
    undefined,
    embed,
  )
  return { index, calls }
}
test('one AI recap combines opposing reasons, deduplicated theories and a related answer without blocking on the archive or writer', async () => {
  const slow = Promise.withResolvers(),
    writer = Promise.withResolvers()
  const { index, calls } = archive(slow)
  const web = await rankEvidence([card], embed)
  const snapshots = [],
    writes = []
  const read = createFanStream(
    index,
    async () => web,
    async (points) => {
      writes.push(points)
      await writer.promise
      return 'Fans discuss how the silver clock protects the ticket and why Walter hid it from the conductor.'
    },
  )
  const complete = read(movie, undefined, undefined, (data) => snapshots.push(data))
  await tick()
  assert.equal(snapshots.filter((s) => s.web).length, 1)
  assert.equal(snapshots.find((s) => s.web).summary.sections[0].excerpt, card.text)
  assert.equal(snapshots.at(-1).recap.sampleSize, 3)
  assert.equal(snapshots.at(-1).links[1].state, 'loading')
  slow.resolve()
  await tick()
  const snapshot = snapshots.at(-1)
  assert.equal(snapshot.recap.sampleSize, 5)
  assert.equal(snapshot.recap.threadCount, 2)
  assert.deepEqual(snapshot.summary.sites, [card.source.site])
  const split = snapshot.summary.sections.find((s) => s.kind === 'debate')
  assert.equal(split.threads.length, 2)
  assert.match(split.text, /island/)
  assert.match(split.text, /gone home/)
  assert.equal(snapshot.summary.sections.find((s) => s.kind === 'theory').repeats, 2)
  assert.ok(
    snapshot.summary.sections.some((s) => s.threads.length && s.source === 0 && s.excerpt === card.text),
  )
  assert.equal(writes.length, 1)
  assert.doesNotMatch(JSON.stringify(snapshots), /private\d|vector|t3_|"body"/)
  writer.resolve()
  await complete
  assert.match(snapshots.at(-1).summary.lead, /silver clock/)
  const warm = []
  await read(movie, undefined, undefined, (data) => warm.push(data))
  assert.equal(calls.length, 4)
  assert.equal(writes.length, 1)
  assert.deepEqual(warm.at(-1).summary, snapshots.at(-1).summary)
})
test('Reddit can finish first and partial failures preserve the available evidence', async () => {
  const slow = Promise.withResolvers(),
    web = Promise.withResolvers()
  const { index } = archive(slow, true)
  const read = createFanStream(index, () => web.promise, null)
  const snapshots = []
  const done = read(movie, undefined, undefined, (s) => snapshots.push(s))
  await tick()
  assert.equal(snapshots.at(-1).summary.sites.length, 0)
  slow.resolve()
  web.reject(Error('timeout'))
  await done
  assert.equal(snapshots.at(-1).recap.threadCount, 1)
  assert.equal(snapshots.at(-1).links[1].state, 'unavailable')
  assert.ok(snapshots.at(-1).summary.sections.every((s) => s.threads.length === 1))
  assert.equal(buildSummary(movie, undefined, { cards: [] }), undefined)
})
test('unrelated answers stay separate, even with a high similarity score or the same title', () => {
  const point = indexed(
    { text: 'One fan praised the Moon Express costumes and lighting.', thread: 'first' },
    [1, 0],
  )
  const recap = { items: [{ kind: 'reaction', points: [point], threads: ['first'], count: 1 }] }
  const web = { cards: [indexed({ ...card, headline: 'Why does the Moon Express stop?' }, [1, 0])] }
  const result = buildSummary(movie, recap, web)
  assert.equal(result.sections.length, 2)
  assert.equal(result.sections[0].source, undefined)
  assert.deepEqual(result.sections[1].threads, [])
  assert.doesNotMatch(JSON.stringify(result), /debate|counterpoint/)
})
test('reject unsupported consensus, a new character or a one-sided generated sentence', () => {
  const input = [
    'The silver clock hides the ticket.',
    'Walter keeps the ticket safe from the conductor.',
  ]
  assert.equal(
    supportedLead('Fans agree that the silver clock keeps the ticket safe from Walter.', input),
    false,
  )
  assert.equal(
    supportedLead('Fans discuss how the silver clock hides the ticket from Merlin.', input),
    false,
  )
  assert.equal(supportedLead('Fans discuss how the silver clock hides the ticket.', input), false)
  assert.equal(supportedLead(null, input), false)
})
