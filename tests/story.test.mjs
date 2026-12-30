import assert from 'node:assert/strict'
import test from 'node:test'
import { storyEvidence } from '../engine/story-evidence.mjs'
import { connectClue } from '../engine/story-links.mjs'
import { visionRequest, checkVisionResult } from '../engine/local-vision.mjs'

test('a new movie uses image text and cast to find one relevant scene', () => {
  const movie = {
    title: 'Race at Noon',
    pageid: 8,
    characters: ['Anton Jones', 'Clara Romero'],
    plot: 'Anton Jones heads straight for the finish line. Clara Romero trades her racing bike for a skateboard. The race ends just before sunset.',
    alt: 'DO_NOT_SEND',
    joke: 'DO_NOT_SEND',
  }
  const found = storyEvidence(movie, undefined, 'CLARA AND HER SKATEBOARD', ['finish line'])
  assert.equal(found.detail, 'Clara Romero trades her racing bike for a skateboard.')
  assert.equal(found.source, 'Wikipedia')
  const url = 'data:image/jpeg;base64,dGVzdA=='
  const request = visionRequest(movie, undefined, url, found)
  const [image, task] = request.messages[1].content
  assert.equal(image.image_url.url, url)
  assert.ok(task.text.includes(found.detail))
  assert.match(task.text, /Clara Romero/)
  assert.doesNotMatch(task.text, /DO_NOT_SEND|race ends/)
})

test('a web series can match an earlier episode without accessing later seasons', () => {
  const series = {
    title: 'Summer School',
    kind: 'series',
    pageid: 77,
    premise: 'Nadia opens a new school in the countryside.',
    characters: ['Nadia Young', 'Hugo Moss'],
    episodes: [
      { season: 1, number: 6, summary: 'Hugo Moss accidentally locks his homework in a locker.' },
      { season: 2, number: 1, summary: 'Nadia welcomes the new students back to school.' },
      { season: 3, number: 1, summary: 'Hugo Moss trades homework for the secret locker combination.' },
    ],
  }
  const found = storyEvidence(series, 2, 'SECRET LOCKER COMBINATION HOMEWORK', ['Hugo'])
  assert.equal(found.episode, 'S1 · E6')
  assert.equal(found.source, 'TVmaze')
  assert.ok(found.detail.includes('accidentally'))
  assert.doesNotMatch(JSON.stringify(visionRequest(series, 2, 'image', found)), /trades/)
  const unmatched = storyEvidence(series, 1, 'UNRELATED')
  assert.equal(unmatched.detail, series.premise)
  assert.equal(unmatched.episode, undefined)
  assert.equal(storyEvidence(series, 1, 'LOCKER').episode, undefined)
  assert.equal(storyEvidence(series, 1, 'HUGO MOSS').episode, undefined)
  assert.equal(storyEvidence(series, 1, 'HUGO LOCKER').episode, 'S1 · E6')
})

test('a matched scene can pick up a connected reveal, skipping unrelated twists', () => {
  const found = storyEvidence(
    {
      title: 'The Second Duel',
      characters: ['Clara', 'Anton', 'Hugo'],
      plot: 'Clara and Anton race one another at the park. Hugo is secretly a referee for the race. Anton is revealed to be Clara’s long-lost brother.',
    },
    undefined,
    'CLARA AND ANTON RACE',
  )
  assert.match(found.detail, /park.*brother/)
  assert.doesNotMatch(found.detail, /Hugo/)
  assert.match(found.question, /ironic/)
})

test('recurring wordplay needs the matching work, season, on-image text and visual confirmation', () => {
  const series = { title: 'Breaking Bad', year: '2008', kind: 'series' }
  const evidence = storyEvidence(series, 2, 'WE NEED TO COOK. SOUP.')
  assert.match(evidence.detail, /meth/)
  assert.match(connectClue(evidence.frame, 'Walt wants soup.', evidence.words), /kitchen/)
  assert.equal(connectClue(evidence.frame, 'Pizza.', evidence.words), undefined)
  assert.equal(storyEvidence(series, 2, 'WE NEED TO COOK', ['soup']).frame, undefined)
  assert.equal(storyEvidence({ ...series, year: 2025 }, 2, evidence.words).frame, undefined)
  assert.doesNotMatch(storyEvidence(series, 1, 'Say my name').detail, /Heisenberg/)
  assert.match(storyEvidence(series, 5, 'Say my name').detail, /Heisenberg/)
  const other = storyEvidence(
    { title: 'Avengers: Endgame', year: 2019 },
    undefined,
    'Another absolute win',
  )
  assert.equal(other.frame, undefined)
  assert.doesNotMatch(other.question, /student/)
  const farewell = storyEvidence({ title: 'Avengers: Endgame', year: 2019 }, undefined, 'LOVE YOU 3000')
  assert.match(connectClue(farewell.frame, '3000', farewell.words), /Morgan.*goodbye/)
  assert.equal(connectClue(farewell.frame, '2000', farewell.words), undefined)
})

test('reject flat visual descriptions but allow an explicit comparison', () => {
  const detail = 'The burglars build dreams inside other dreams.'
  assert.equal(checkVisionResult({ detail, summary: 'The image shows three men at a desk.' }), null)
  const summary =
    'The image shows a conversation inside a conversation, mirroring the layers of the dream.'
  assert.equal(checkVisionResult({ detail, summary }).summary, summary)
})
