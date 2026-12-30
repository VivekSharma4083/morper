import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guide, keyOf, paths } from '../src/graph.ts'
import films from '../src/films.json' with { type: 'json' }

test('all prerequisites are earlier than their target and omit its ending', () => {
  for (const film of films) {
    for (const edge of paths[film.id] ?? []) {
      const sameYearDates = { 'Captain Marvel': '2019-03-08', 'Avengers: Endgame': '2019-04-26' }
      assert.ok(
        edge.year < Number(film.year) ||
          (edge.year === Number(film.year) && sameYearDates[edge.title] < sameYearDates[film.title]),
      )
      assert.notEqual(edge.title, film.title)
      assert.ok(edge.background && edge.event && edge.people)
    }
    const { titles, edges } = guide(film.id, [], true)
    assert.equal(guide(film.id, titles.map(keyOf), true).edges.length, 0)
    assert.ok(guide(film.id, [], false).edges.length <= edges.length)
  }
})
test('Endgame omits watched and optional titles independently', () => {
  const seen = ['Captain America: Civil War (2016)']
  assert.deepEqual(
    guide('endgame', seen, false).edges.map((e) => e.title),
    ['The Avengers', 'Avengers: Infinity War'],
  )
  assert.ok(guide('endgame', seen, true).edges.some((e) => e.title === 'Iron Man'))
  assert.ok(guide('endgame', seen, true).edges.every((e) => !seen.includes(keyOf(e))))
})
test('one movie can supply more than one character connection', () => {
  const { edges, titles } = guide('dune2', [], false)
  assert.equal(titles.length, 1)
  assert.equal(edges.length, 2)
  assert.equal(guide('dune2', ['Dune (2021)'], false).edges.length, 0)
})
test('separate Batman continuities stay separate', () => {
  assert.equal(guide('batman', [], true).titles.length, 0)
  assert.equal(guide('dark', [], false).edges[0].title, 'Batman Begins')
})
