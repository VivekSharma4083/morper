import test from 'node:test'
import assert from 'node:assert/strict'
import { timeline, selectSeason, seasonCatchup, prepareSeries, seriesSetup } from '../engine/series.mjs'
import { creditRows } from '../engine/library.mjs'
import { reddit } from '../sources.mjs'

function sample() {
  const episode = (season, number, summary, overrides = {}) => ({
    season,
    number,
    type: 'regular',
    airdate: '2020-01-01',
    name: 'Episode ' + summary,
    summary,
    ...overrides,
  })
  return {
    id: 123,
    name: 'Test Show',
    premiered: '2020-01-01',
    _embedded: {
      episodes: [
        episode(1, 1, '<b>Ana</b> travels to town.'),
        episode(1, 2, 'Special', { type: 'significant_special' }),
        episode(2, 2, 'The hidden event.'),
        episode(2, 1, 'Ana Jones leaves home.'),
        episode(3, 1, 'Later plot.'),
        episode(4, 1, 'Unaired', { airdate: '2999-01-01' }),
        episode(4, 2, 'Bad date', { airdate: 'TBA' }),
      ],
      cast: ['Ana Jones', 'Future Jones', 'Carlos Smith', 'Sam Smith'].map((name) => ({
        character: { name },
        person: { name: 'Actor ' + name },
      })),
    },
  }
}
test('setup includes aired episode numbers only and no plot, titles, cast or names', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(sample()))
  const setup = await seriesSetup('123')
  assert.deepEqual(
    setup.seasons.map((s) => s.episodes),
    [[1], [1, 2], [1]],
  )
  assert.doesNotMatch(JSON.stringify(setup), /Ana|hidden event|Special|Later plot/)
  const plan = await prepareSeries('123', 'catch', 2, 2)
  assert.equal(plan.titles.length, 2)
  assert.equal(plan.titles[1].title, 'Test Show · Season 2 · through E1')
  assert.equal(plan.titles[0].list[0].summary, 'Ana travels to town.')
  assert.doesNotMatch(JSON.stringify(plan), /hidden event|Special|Later plot/)
  const report = await seasonCatchup(plan, 1, false, ['Test Show · Season 1 (2020)'], {})
  assert.equal(report.edges.length, 1)
  assert.deepEqual(report.edges[0].topics, ['Ana'])
  assert.doesNotMatch(JSON.stringify(report), /leaves home|Future|hidden event|Later plot/)
})
test('premiere, unknown episodes and selected season respect the spoiler boundary', () => {
  const data = timeline(sample())
  assert.deepEqual(selectSeason(data, 'catch', 1, 1).titles, [])
  assert.throws(() => selectSeason(data, 'catch', 2, 3), /Unknown episode/)
  assert.throws(() => selectSeason(data, 'catch', 4, 1), /Unknown episode/)
  const larp = selectSeason(data, 'larp', 2, 1)
  assert.equal(larp.selected.list.length, 2)
  assert.doesNotMatch(JSON.stringify(larp), /Later plot|travels to town/)
  assert.match(JSON.stringify(larp), /hidden event/)
  const all = selectSeason(data, 'catch', 3, 1)
  assert.equal(all.titles[1].list.length, 2)
})
test('credits fallback reads the actor and character only', () => {
  const source = [
    '== Cast ==',
    '{|',
    '|-',
    '! Character',
    '! Portrayed by',
    '! Season 4',
    '|-',
    '| Sam "Ace" Drew',
    '| [[Some Actor]]',
    '| Secret event',
    '|}',
    '== Plot ==',
    'Later plot',
  ].join('\n')
  assert.deepEqual(creditRows(source), [{ name: 'Sam "Ace" Drew', actor: 'Some Actor' }])
})
test('approved discussion search includes the chosen season', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).searchParams.get('q'), '"Test Show" season 2 discussion')
    return Response.json({ data: { children: [] } })
  })
  const env = { MORPER_REDDIT_TOKEN: 'test', MORPER_REDDIT_AGENT: 'test' }
  assert.deepEqual(await reddit({ title: 'Test Show', season: 2 }, env, true), [])
})
