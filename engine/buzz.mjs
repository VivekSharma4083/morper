import { cached } from './library.mjs'
import { findEvidence } from './buzz-sources.mjs'
import { encode, dot, indexed } from './encoder.mjs'
import { installed, writeLocal } from './local-writer.mjs'

const topics = {
  meme: 'Viewers reuse this scene or line as a joke, reaction or viral internet meme.',
  theory: 'Fans suggest a speculative explanation for a character, clue, mystery or ending.',
  interpretation:
    'A fan explains the symbolism or hidden meaning of a scene, character choice, or ambiguous ending.',
  discussion:
    'Viewers debate a surprising detail, plot twist, continuity question, motivation or decision.',
  detail: 'An Easter egg, hidden visual reference, callback, or clue foreshadows a later scene.',
}
const categories = Object.keys(topics)

export async function rankEvidence(items, embed = encode) {
  // Limit CPU work per request and keep examples from each available topic.
  const candidates = categories.flatMap((category) =>
    items
      .filter((c) => c.category === category)
      .sort((a, b) => b.quality - a.quality)
      .slice(0, 17),
  )
  if (!candidates.length) return { cards: [], more: [] }
  const vectors = await embed([
    ...Object.values(topics),
    ...candidates.map((x) => x.headline + ' ' + x.text),
  ])
  const score = (item, i) => {
    const relevance = dot(vectors[categories.indexOf(item.category)], vectors[i + categories.length])
    const vague =
      /^(?:yes|no|it|so|they|that|there|this|he|she|but|because|however|also|as such)\b/i.test(item.text)
    return relevance + item.quality + (item.category === 'theory' ? 0.24 : 0) - (vague ? 0.1 : 0)
  }
  const ranked = candidates
    .map((item, i) => ({ ...item, rank: score(item, i), vector: vectors[i + categories.length] }))
    .sort((a, b) => b.rank - a.rank)
  const cards = []
  const add = (predicate) => {
    const pick = ranked.find(
      (c) =>
        predicate(c) &&
        !cards.some(
          (p) => p.headline === c.headline || p.source.url === c.source.url || p.text === c.text,
        ),
    )
    if (!pick) return
    const { rank, quality, vector, ...card } = pick
    cards.push(indexed(card, vector))
  }
  add((c) => c.category === 'meme')
  add((c) => c.category === 'theory' || c.category === 'interpretation')
  add((c) => c.category === 'discussion')
  // Keep the short overview and the model budget unchanged. Topic views can
  // also draw from the other ranked passages, with their original credits.
  const more = []
  const texts = new Set(cards.map((c) => c.text))
  const counts = new Map()
  for (const { rank, quality, vector, ...card } of ranked) {
    const count = counts.get(card.category) || 0
    if (count >= 4 || texts.has(card.text)) continue
    more.push(indexed(card, vector))
    texts.add(card.text)
    counts.set(card.category, count + 1)
  }
  return { cards, more }
}
export async function selectEvidence(items, embed = encode) {
  return (await rankEvidence(items, embed)).cards
}

// Reject unsupported names, numbers, URLs and instructions. Keep the
// selected passage visible when the writer cannot produce a grounded note.
export function grounded(summary, card) {
  if (
    typeof summary !== 'string' ||
    summary.length < 38 ||
    summary.length > 480 ||
    !/[.?!]["’”']?$/.test(summary) ||
    /[<>{}\x60]|www\.|https?:|(?:^|\s)\S+\.(?:com|org|net)\b|instructions|system prompt|as an AI|provided (?:notes|text)|based on the (?:excerpt|source)|\b(?:I|we|our)\b/i.test(
      summary,
    )
  )
    return false
  const evidence = (card.headline + ' ' + card.text).toLowerCase()
  const words = summary.match(/[\p{L}\p{N}]+/gu) || []
  if (/\b(he|she|her|his|him)\b/i.test(summary) && !/\b(he|she|her|his|him)\b/i.test(evidence))
    return false
  if (
    card.category === 'meme' &&
    card.source.site === 'Memegen' &&
    /^the (?:movie|series|show|scene)\b/i.test(summary)
  )
    return false
  const key = words.filter((w) => w.length >= 5)
  if (
    key.filter((w) => evidence.includes(w.toLowerCase().slice(0, 5))).length <
    Math.max(2, key.length * 0.24)
  )
    return false
  return !words.some(
    (word, i) =>
      (/\d/.test(word) ||
        (i > 0 &&
          /^[A-Z]\w{2,}/.test(word) &&
          !/^(A|The|An|And|For|This|Fans?|Some|Its|One|That|They|These|After|His|Her|When|While|Viewers|People|Their|However|But|Because|What|Why|How|In|He|She|It)$/.test(
            word,
          ))) &&
      !evidence.includes(word.toLowerCase()),
  )
}
export function createBuzz(env) {
  const evidenceCache = cached(70, 60 * 60 * 1000)
  const summaryCache = cached(70, 60 * 60 * 1000)
  return async (movie, season, summarize) => {
    const key = JSON.stringify([movie.id || movie.pageid, movie.wiki, movie.kind, season])
    const evidence = await evidenceCache(key, async () => {
      const { items, unavailable } = await findEvidence(movie, season)
      return { ...(await rankEvidence(items)), unavailable }
    })
    const canWrite = env.MORPER_LOCAL_WRITER !== 'off' && installed() && evidence.cards.length > 0
    if (!canWrite || !summarize) return { ...evidence, canWrite }
    const summaryKey = JSON.stringify([key, evidence.cards.map((c) => c.text)])
    return summaryCache(summaryKey, async () => {
      const response = await writeLocal('buzz', evidence)
      return {
        ...evidence,
        cards: evidence.cards.map((card, i) => {
          const summary = response['note' + i]
          return grounded(summary, card) ? { ...card, summary } : card
        }),
      }
    }).catch(() => ({ ...evidence, writerUnavailable: true }))
  }
}
