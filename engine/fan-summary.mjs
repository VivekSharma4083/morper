import { similarity } from './encoder.mjs'
import { cached } from './library.mjs'
import { writeSynthesis } from './comment-digest.mjs'
import { grounded } from './buzz.mjs'

const ignored = new Set(
  'about after again also another because been between both character could debate different discussion does each ending even fans feels film first from have into just like liked more movie other people really same scene season series show some story that their them then theory there they think this what when where which with would viewer'.split(
    ' ',
  ),
)
function terms(text) {
  return new Set((text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []).filter((w) => !ignored.has(w)))
}
const shared = (a, b) => [...a].filter((word) => b.has(word)).length
const sections = {
  debate: 'Where fans split',
  theory: 'A fan theory',
  question: 'An open question',
  joke: 'The inside joke',
  reaction: 'What stood out',
}
const sourceLabels = {
  discussion: 'Another question',
  interpretation: 'One interpretation',
  theory: 'A fan theory',
  detail: 'A clue worth noticing',
  meme: 'The running joke',
}
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })
function passage(card, focus) {
  // Extract one complete sentence from a ranked answer or article. Preserve
  // the source's wording, qualifiers and attribution in the evidence drawer.
  const lines = Array.from(sentences.segment(card.text), (x) => x.segment.trim()).filter(
    (s) =>
      s.length >= 36 &&
      s.length <= 290 &&
      /[.!?]["’”']?$/.test(s) &&
      !/^(?:yes|no|he|she|it|they|this|that|these|those|but|so|also|however|because|as such|and|therefore|edit|from screenrant|rules since)\b|\b(?:below|above|see here|click|i|my|we|you|our)\b|https?:|[<>{}]/i.test(
        s,
      ),
  )
  const rank = (s) =>
    shared(terms(s), focus) +
    Number(/\b(?:because|explains?|reason|suggests?|implies|rather|means|why|instead)\b/i.test(s)) * 0.6
  return lines.sort((a, b) => rank(b) - rank(a))[0]
}
function summarizeItem(item) {
  const [first, other] = item.points.map((p) => p.text)
  if (!other) return first
  const counter = other.replace(/^One (fan|viewer) /, 'Another $1 ')
  if (item.kind === 'question')
    return first + ' ' + (counter.startsWith('“') ? 'One reply was ' + counter : counter)
  return first + ' ' + (counter.startsWith('“') ? 'A different take was ' + counter : counter)
}
function heading(item) {
  if (item.kind === 'question' && item.points.length > 1) return 'The question and a reply'
  if (item.count > 1 && item.kind === 'theory') return 'A recurring theory'
  return sections[item.kind]
}

// Reuse MiniLM features from both rankers. A match needs shared subject
// words beyond the title. Similarity alone never implies a disagreement.
export function buildSummary(movie, recap, web) {
  const title = terms(movie.title)
  const keywords = (s) => new Set([...terms(s)].filter((w) => !title.has(w)))
  const cards = [...(web?.cards || []), ...(web?.more || [])]
  const external = cards
    .map((card, index) => ({
      card,
      index,
      words: keywords(card.text + ' ' + card.headline),
      excerpt: passage(card, keywords(card.headline)),
    }))
    .filter((e) => e.excerpt && e.card.source.site !== 'Memegen')
  const candidates = [...(recap?.items || []), ...(recap?.more || [])]
    .map((item, i) => {
      const text = summarizeItem(item)
      const words = keywords(text)
      const related = []
      for (const e of external) {
        const overlap = shared(words, e.words)
        if (!overlap) continue
        const score = Math.max(...item.points.map((p) => similarity(p, e.card)))
        if (score < 0.4 || (overlap < 2 && score < 0.55)) continue
        const excerpt = passage(e.card, words)
        if (!shared(words, keywords(excerpt))) continue
        related.push({ ...e, excerpt, rank: score + Math.min(5, overlap) * 0.15 })
      }
      related.sort((a, b) => b.rank - a.rank)
      const weight =
        (item.kind === 'debate' ? 9 : item.points.length > 1 ? 5 : 0) +
        Number(!!related.length) * 3 +
        Math.log2(item.count) * 1.6 +
        Number(/\b(?:because|since|explains?|instead|reason|otherwise|why)\b/i.test(text)) +
        Number(i < recap.items.length) * 0.8 +
        Number(item.kind === 'theory') * 1.2 -
        i * 0.022 +
        Number(!!item.topic && item.topic !== 'the humor') * 0.9 +
        Math.min(8, words.size) * 0.1 -
        Number(
          /(?:\b(?:vs|etc)\.|\b(?:went|said|when|or|the)|\))”$|^“(?:Farewell|Goodbye|Thank you|Before we)\b/i.test(
            text,
          ),
        ) *
          4
      return { item, text, related, weight, words }
    })
    .filter((c) => c.weight > 0)
  // Different threads may discuss the same character or decision without
  // expressing opposing opinions. Present related readings side by side.
  for (const a of candidates) {
    if (a.item.kind !== 'reaction') continue
    for (const b of candidates) {
      if (b.item.kind !== 'reaction' || b.item.threads.some((t) => a.item.threads.includes(t))) continue
      const overlap = shared(a.words, b.words)
      if (!overlap) continue
      const score = similarity(a.item.points[0], b.item.points[0])
      const subject = a.item.topic && a.item.topic === b.item.topic
      if (score < 0.34 || (!subject && overlap < 2 && score < 0.55)) continue
      const rank = score + overlap * 0.12 + Number(subject) * 0.3
      if (!a.pair || rank > a.pair.rank) a.pair = { rank, b }
    }
    if (a.pair) a.weight += 2
  }
  const result = [],
    usedUrls = new Set(),
    seen = new Set(),
    threads = new Set(),
    sites = new Set()
  function addSource(section, e) {
    if (!e) return
    const { card, index, excerpt } = e
    section.source = index
    section.excerpt = excerpt
    usedUrls.add(card.source.url)
    usedUrls.add(card.headline)
    sites.add(card.source.site)
  }
  const fresh = (e) => !usedUrls.has(e.card.source.url) && !usedUrls.has(e.card.headline)
  // Keep the opposing sides together. Prefer another thread and a different
  // kind of finding over four variations on the first high-scoring take.
  while (candidates.length && result.length < (external.length >= 2 ? 3 : 4)) {
    const rank = ({ weight, item }) =>
      weight +
      Number(item.threads.some((t) => !threads.has(t))) * 2 -
      result.filter((s) => s.kind === item.kind).length * 3
    candidates.sort((a, b) => rank(b) - rank(a))
    const { item, text, related, pair } = candidates.shift()
    if (
      item.points.some((p) => seen.has(p.text)) ||
      result.filter((s) => s.kind === item.kind).length >= 2
    )
      continue
    item.points.forEach((p) => seen.add(p.text))
    item.threads.forEach((t) => threads.add(t))
    const section = {
      kind: item.kind,
      label: heading(item),
      topic: item.topic,
      text,
      threads: item.threads,
    }
    if (pair && !seen.has(pair.b.text)) {
      const second = pair.b
      section.label = 'Two perspectives'
      if (section.topic !== second.item.topic) delete section.topic
      section.text =
        text +
        ' ' +
        (second.text.startsWith('“')
          ? 'In another thread, one fan wrote ' + second.text
          : second.text.replace(/^One /, 'Another '))
      section.threads = [...item.threads, ...second.item.threads]
      second.item.threads.forEach((t) => threads.add(t))
      seen.add(second.text)
    }
    if (item.points.length === 1 && item.count > 1) section.repeats = item.count
    if (result.filter((s) => s.source !== undefined).length < 2)
      addSource(
        section,
        related.find(
          (e) =>
            fresh(e) &&
            !candidates.some((c) =>
              c.related.some((other) => other.index === e.index && other.rank > e.rank),
            ),
        ),
      )
    result.push(section)
  }
  // An independent Q&A remains its own reading. Never claim that someone
  // on a different site was responding directly to a Reddit comment.
  const goal = result.length ? 2 : 3
  while (result.length < 5 && result.filter((s) => s.source !== undefined).length < goal) {
    const options = external.filter(fresh)
    const priority = (e) =>
      Number(!sites.has(e.card.source.site)) * 2 + Number(!!e.card.questionSource) - e.index * 0.04
    const e = options.sort((a, b) => priority(b) - priority(a))[0]
    if (!e) break
    const { card } = e
    const section = { kind: 'context', label: sourceLabels[card.category], threads: [] }
    if (card.questionSource && card.headline.length < 170) section.text = card.headline
    if (!result.length && section.label === 'Another question') section.label = 'A fan question'
    addSource(section, e)
    result.push(section)
  }
  if (!result.length) return
  return { sections: result, sites: [...sites], overview: recap?.overview }
}

// Require concrete contributions from both notes. An unsupported model
// output is discarded and the sourced extractive summary stays in place.
export function supportedLead(line, points) {
  if (
    !/^Fans (?:discuss|question|wonder|debate|ask|consider|explore|point|focus|speculate|compare|note|mention|highlight|reflect)\b/.test(
      line,
    ) ||
    line.length > 258 ||
    /\b(?:all|everyone|most|unanimous|consensus|agree|disagree|obvious|definitely|proves?|confirmed|clearly|majority|universally|always|never|nobody)\b|[;:]/i.test(
      line,
    ) ||
    !grounded(line, { headline: '', text: points.join(' ') })
  )
    return false
  const words = terms(line)
  const groups = points.map(terms)
  const evidence = terms(points.join(' '))
  return (
    words.size >= 3 &&
    shared(words, evidence) >= words.size * 0.68 &&
    groups.every((g, i) => [...g].some((w) => words.has(w) && !groups[1 - i].has(w)))
  )
}
function leadNotes(summary) {
  const views = summary?.sections.filter((s) => s.threads.length) || []
  if (!views.length) return
  const linked = views.find((s) => s.excerpt)
  if (linked) return [linked.text, linked.excerpt]
  const second = views.find((s) => s.threads.some((t) => !views[0].threads.includes(t)))
  if (second) return [views[0].text, second.text]
  const forum = summary.sections.find((s) => s.excerpt && s.text)
  if (forum) return [views[0].text, forum.excerpt]
}

// Stream the first usable finding without a barrier between providers.
// Send the web payload once. Later summaries refer to its stable indexes.
export function createFanStream(index, buzz, write = writeSynthesis) {
  const leads = cached(80, 15 * 60 * 1000)
  const briefs = new WeakMap()
  function brief(movie, recap, web) {
    // Finished recaps and ranked web evidence keep their identity across
    // viewers. Release the synthesis when either source cache expires.
    if (!recap || !web) return buildSummary(movie, recap, web)
    if (!briefs.has(recap)) briefs.set(recap, new WeakMap())
    const versions = briefs.get(recap)
    if (!versions.has(web)) versions.set(web, buildSummary(movie, recap, web))
    return versions.get(web)
  }
  return async (movie, season, dates, notify, signal) => {
    let snapshot = { links: [], searching: true, unavailable: false },
      web,
      summary
    function publish(extra = {}) {
      if (signal?.aborted) return
      summary = brief(movie, snapshot.recap, web)
      notify({ ...snapshot, ...extra, summary })
    }
    const context = buzz(movie, season, false)
      .catch(() => null)
      .then((value) => {
        web = value
        publish({ web })
      })
    const reading = index
      .overview(
        movie,
        season,
        dates,
        (data) => {
          snapshot = data
          publish()
        },
        signal,
      )
      .catch(() => {
        snapshot = {
          ...snapshot,
          searching: false,
          unavailable: true,
          links: snapshot.links.map((l) => (l.state === 'loading' ? { ...l, state: 'unavailable' } : l)),
        }
        publish()
      })
    await Promise.all([context, reading])
    if (!write || signal?.aborted) return
    const notes = leadNotes(summary)
    if (!notes) return
    const writing = leads(JSON.stringify([movie.id || movie.pageid, season, notes]), async () => {
      const line = await write(notes)
      if (supportedLead(line, notes)) return line
    }).catch(() => null)
    // A queued optional opening sentence must not keep a reader waiting
    // behind meme analysis on shared hosts. Late successes warm the cache.
    let timer
    const deadline = new Promise((resolve) => {
      timer = setTimeout(resolve, 3500)
    })
    try {
      const lead = await Promise.race([writing, deadline])
      if (lead && !signal?.aborted) notify({ ...snapshot, summary: { ...summary, lead } })
    } finally {
      clearTimeout(timer)
    }
  }
}
