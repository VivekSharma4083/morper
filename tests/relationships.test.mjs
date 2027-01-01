import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storyRelationships, contextRelationships, plotRelationships } from '../src/relationships.ts'
import { earlierLinks, introductoryLinks } from '../src/earlierLinks.ts'
import { storyLinks } from '../src/characterLinks.ts'
import { guide, keyOf } from '../src/graph.ts'
import films from '../src/films.json' with { type: 'json' }

test('featured maps cover the full LARP cast without self links or duplicate pairs', () => {
  for (const f of films) {
    const pairs = new Set()
    const cast = new Set()
    for (const [a, b, , label, detail] of storyLinks[f.id]) {
      assert.notEqual(a, b)
      assert.ok(label && detail)
      pairs.add([a, b].sort().join('|'))
      cast.add(a).add(b)
    }
    assert.equal(pairs.size, storyLinks[f.id].length)
    assert.deepEqual(cast, new Set(f.people.map((p) => p[0])), f.title)
  }
})
test('earlier map is limited to the chosen depth, spoiler threshold and unwatched titles', () => {
  for (const f of films) {
    const { titles, edges } = guide(f.id, [], false)
    const results = earlierLinks(edges, true)
    assert.ok(results.every((t) => edges.some((e) => t.source === e.title)))
    if (titles.length) assert.ok(results.length)
    else assert.ok(introductoryLinks(f.id).length)
    assert.deepEqual(earlierLinks(guide(f.id, titles.map(keyOf), true).edges, true), [])
  }
  const dune = guide('dune2', [], false).edges
  assert.match(JSON.stringify(earlierLinks(dune, true)), /Jamis/)
  assert.doesNotMatch(JSON.stringify(earlierLinks(dune, false)), /Jamis|duel|marriage/)
  const core = guide('endgame', [], false).edges
  assert.ok(!earlierLinks(core, false).some((t) => t.source === 'Avengers: Infinity War'))
  assert.ok(earlierLinks(core, true).some((t) => t.source === 'Avengers: Infinity War'))
  assert.ok(
    earlierLinks(guide('endgame', [], true).edges, false).some((t) => t.source === 'Thor: Ragnarok'),
  )
})
test('episode evidence only when allowed, no character guesses from ambiguous surnames', () => {
  const edge = {
    title: 'Season 1',
    topics: ['Jane Gray', 'Max Gray', 'Theo'],
    event: 'Theo attacks Jane.',
    episodes: [{ number: 4, summary: 'Jane protects Max. Gray loves Theo.' }],
  }
  const links = contextRelationships([edge], true)
  assert.equal(links.length, 2)
  assert.equal(links[0].label, 'Helping hand')
  assert.equal(links[0].source, 'Season 1 · Episode 4')
  assert.equal(links[1].kind, 'Conflict')
  const safe = contextRelationships([edge], false)
  assert.ok(safe.every((t) => t.label === 'Shared cast'))
  assert.doesNotMatch(JSON.stringify(safe), /protects|attacks|loves|Episode 4/)
  assert.deepEqual(contextRelationships([{ ...edge, topics: ['Max'] }], true), [])
})
test('generated ties distinguish a relationship from a co-mention or credits', () => {
  const people = ['Rin', 'Theo', 'June', 'Tom'].map((name) => ({ name, detail: '' }))
  const story = ['Rin’s brother Theo arrives. Theo and June are at the airport. Tomorrow, Rin travels.']
  const links = storyRelationships({ people, story }, 'Season 1')
  assert.equal(links.length, 3)
  assert.equal(links[0].kind, 'Family')
  assert.equal(links[1].label, 'In the same passage')
  assert.equal(links[2].label, 'Shared cast')
  assert.deepEqual(storyRelationships({ people: [], story }, 'Test'), [])
})
test('movie links survive writer compression but disappear when prior events are hidden', () => {
  const topics = ['Jim Park', 'Sasha Kim']
  const relationships = plotRelationships(
    topics,
    'Prequel',
    'Sasha betrays Jim. This paragraph was left out of the recap.',
  )
  const edge = { title: 'Prequel', topics, event: '', relationships }
  assert.equal(contextRelationships([edge], true)[0].detail, 'Sasha betrays Jim.')
  assert.doesNotMatch(JSON.stringify(contextRelationships([edge], false)), /betrays/)
})
test('a relationship after a pair of names must refer to that pair', () => {
  const classify = (line) => plotRelationships(['Ana', 'Sam'], 'Story', line)[0].kind
  assert.equal(classify('Ana and Sam are now romantically involved.'), 'Love')
  assert.equal(classify('Ana and Sam learn that their parents are rivals.'), 'Context')
  assert.equal(classify('Ana and Sam are not siblings.'), 'Context')
})
test('visible series credits reconcile nicknames without borrowing names from hidden recaps', () => {
  const actors = ['Actor One', 'Actor Two']
  const first = { title: 'Season 1', topics: ['Walter', 'Jesse'], actors, event: '' }
  const second = { title: 'Season 2', topics: ['Walt', 'Jesse'], actors, event: 'Walt helps Jesse.' }
  const both = contextRelationships([first, second], true)
  assert.equal(both.length, 1)
  assert.equal(both[0].a, 'Walter')
  assert.equal(both[0].kind, 'Allies')
  assert.equal(contextRelationships([second], true)[0].a, 'Walt')
})
