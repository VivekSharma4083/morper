import test from 'node:test'
import assert from 'node:assert/strict'
import { predecessors, cached, filmPage } from '../engine/library.mjs'
import { rewrite } from '../engine/writer.mjs'
import { reddit } from '../sources.mjs'

const item = (id) => ({ datavalue: { value: { id } } })
const member = (series, prev) => ({ mainsnak: item(series), qualifiers: { P155: [item(prev)] } })
test('Toy Story follows the franchise, not the release order of the studio', () => {
  const toy = {
    claims: {
      P179: [member('Pixar', 'Up'), member('Toy Story', 'Toy Story 2')],
      P155: [{ mainsnak: item('Toy Story 2') }],
    },
  }
  assert.deepEqual(predecessors(toy), [{ series: 'Toy Story', id: 'Toy Story 2' }])
  const first = { claims: { P179: [member('Pixar', 'other'), member('Toy Story', undefined)] } }
  assert.deepEqual(predecessors(first, 'Toy Story'), [])
  assert.deepEqual(predecessors(first), [])
})
test('exclude franchises and soundtracks, keep films', () => {
  const record = { ns: 0, title: 'Avatar', description: '2009 film by James Cameron' }
  assert.ok(filmPage(record))
  for (const description of ['American film series', 'video game', 'film soundtrack'])
    assert.ok(!filmPage({ ...record, description }))
})
test('in-flight retrieval deduplicates requests and a failed request is retriable', async () => {
  const load = cached(4)
  let calls = 0
  await Promise.all([load('x', () => ++calls), load('x', () => ++calls)])
  assert.equal(calls, 1)
  await assert.rejects(load('z', () => Promise.reject(Error('timeout'))))
  assert.equal(await load('z', () => 42), 42)
})
test('Reddit access is optional, bound to the movie and filters removed comments', async (t) => {
  const film = { title: 'Example', year: '2000' }
  assert.equal(await reddit(film, {}), null)
  const permalink = '/r/movies/comments/abc/example/'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.startsWith('https://oauth.reddit.com/'))
    assert.equal(options.headers.Authorization, 'Bearer test')
    const data = { title: 'Example discussion', permalink, subreddit: 'movies' }
    const listing = { data: { children: [{ data }, { data: { ...data, over_18: true } }] } }
    const replies = {
      data: {
        children: [
          { kind: 't1', data: { ...data, body: 'I liked the film.' } },
          { kind: 't1', data: { ...data, body: '[removed]' } },
        ],
      },
    }
    return Response.json(url.includes('/search?') ? listing : [listing, replies])
  })
  const posts = await reddit(film, { MORPER_REDDIT_TOKEN: 'test', MORPER_REDDIT_AGENT: 'test' }, true)
  assert.equal(posts.length, 2)
  assert.equal(posts[1].text, 'I liked the film.')
})
test('optional writer never receives Reddit material or the target title in recap prompts', async (t) => {
  const env = { MORPER_AI_URL: 'http://localhost:1234/chat', MORPER_AI_MODEL: 'model' }
  const obj = {
    edges: [{ title: 'Predecessor', event: 'A film event.', secret: 'target title' }],
    posts: ['private comment'],
  }
  t.mock.method(globalThis, 'fetch', async (_, opts) => {
    assert.ok(!opts.body.includes('private comment') && !opts.body.includes('target title'))
    return Response.json({
      choices: [{ message: { content: '{"recaps":[{"index":0,"event":"Reworded event."}]}' } }],
    })
  })
  const output = await rewrite('catch', obj, env)
  assert.equal(output.edges[0].event, 'Reworded event.')
})
test('malformed model output falls back to local evidence', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [] }))
  const g = await rewrite(
    'larp',
    { story: ['one'], people: [] },
    { MORPER_AI_URL: 'http://localhost:1234', MORPER_AI_MODEL: 'sample' },
  )
  assert.equal(g.writerUnavailable, true)
  assert.equal(g.engine, 'MiniLM')
})
