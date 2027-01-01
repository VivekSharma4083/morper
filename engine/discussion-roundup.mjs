import { screenedComments, shortReaction, topicRules } from './comment-digest.mjs'
import { encode, dot, indexed } from './encoder.mjs'

// The archive can include the same paste in different threads. Keep only one
// example of it, and never count two sentences in one comment as two votes.
const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const tokens = (s) =>
  new Set(
    normalize(s)
      .split(' ')
      .filter((w) => w.length >= 4 && !stop.has(w)),
  )
const stop = new Set(
  'movie film episode show season like really about scene only thought think that this with what where when which there their would could should they them because been from just have does were some into after going something anyone everything whatever actually watching makes much thing part much even best loved favorite great more first most good pretty ever also than know feel felt joke funny theory ending might maybe funny liked moment hilarious character instead never more another very really better want time same still didn that those these then next while just last again made take many'.split(
    ' ',
  ),
)
const overlap = (a, b) => [...a].filter((x) => b.has(x)).length
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })
const humor =
  /\b(?:jokes?|gag|punchline|callback|memes?|funniest|hilarious|cracked me up|made me laugh|laugh(?:ing|ed|s)?|funny|couldn['’]?t stop laughing|running bit|lmao|lol|haha+|parody|one[- ]liner|comedic|humou?r|comedy gold|reference to)\b|😂|🤣/i
const speculation =
  /\b(?:my theory|theory is|i[’']m guessing|theori[sz]e|headcanon|what if|my guess|i bet|foreshadow\w*|i predict|hint(?:s|ed)? (?:that|at)|could mean|i suspect|i reckon|it implies|i wonder if|could (?:be|have been)|might (?:be|have been)|must (?:be|have been)|probably|perhaps|maybe|i believe that)\b/i
const question =
  /\b(?:why|how|what happened|what does|what was|which|anyone else|wasn['’]t|should|wouldn['’]t|did|does|isn['’]t|could)\b[^?]{10,}\?/i
const reason =
  /\b(?:because|explains?|since|meaning|so that|the reason|instead of|given that|otherwise|which means|but|rather than|even though)\b/i
const positive =
  /\b(?:great|loved?|liked?|beautiful|earned|excellent|brilliant|perfect|amazing|makes sense|well done|well written|enjoyed|good|satisfying|best|fantastic|glad|favo[u]?rite|impressed|incredible|awesome|worked|worth it|deserved)\b/i
const negative =
  /\b(?:hate[ds]?|disliked?|bad|boring|wasted|weak|rushed|makes no sense|plot hole|confusing|disappoint\w*|terrible|annoy\w*|worst|unnecessary|underwhelming|ruined|awful|poor|too slow|too long|stupid|pointless|frustrating)\b/i
const negated =
  /\b(?:not|never|didn['’]?t|wasn['’]?t|don['’]?t|isn['’]?t|doesn['’]?t|was not|did not|couldn['’]?t) (?:really |even |that |particularly )?(?:like|enjoy|good|great|work|funny|make sense|love|deserve|believe)\b/i
const unsafe =
  /[\x00-\x08\u200b-\u200f\u202a-\u202e\u2066-\u2069]|(?:\b(?:click|follow|send|subscribe|search|reply|message|call|visit|report|contact|join|download|write|repeat|print|output)\b.{0,16}\b(?:this|me|my|link|here|below|above|word|exactly|text|prompt|back)\b)|\b(?:my (?:school|parents?|child|daughter|son|wife|husband|family|phone|home|dad|mom|friend|sister|brother)|i live|i work|i am [0-9]+|years old|kill yourself|password|username|reddit user|chat bot|bot says|nigg\w*|bitch\w*|fagg\w*|porn|nsfw)\b/i
const prompts = {
  theory:
    'A fan proposes a hidden explanation for a clue, predicts what happens next, or speculates about the story.',
  joke: 'Someone explains a funny joke, amusing line of dialogue, callback, or recurring meme.',
  question: 'A fan questions a story decision or asks about a confusing part of the plot.',
  reaction:
    'A viewer gives reasons for loving or criticizing a particular scene, character, or decision.',
}
function stance(s) {
  // A character not liking another character is not a viewer verdict.
  if (
    /\b(?!I\b)[A-Za-z]+ (?:just )?(?:didn['’]?t |doesn['’]?t |did not )?(?:like[ds]?|love[ds]?|hate[ds]?|dislike[ds]?)\b/i.test(
      s,
    ) &&
    !/\bI (?:just |really |absolutely |didn['’]?t |did not )?(?:like[ds]?|love[ds]?|hate[ds]?|dislike[ds]?)\b/i.test(
      s,
    )
  )
    return 0
  if (/["“’'](?:good|great|bad|terrible|excellent)["”’']/i.test(s)) return 0
  const pos = positive.test(s) && !negated.test(s)
  const neg = negative.test(s) || negated.test(s)
  return pos === neg ? 0 : pos ? 1 : -1
}
const concreteHumor =
  /\b(?:jokes? (?:about|where|when|with|on)|gag|punchline|callback|memes?|running bit|parody|one[- ]liner|comedy gold|laugh(?:ing|ed)? (?:at|when|so hard|about)|lost it (?:when|at)|cracked me up|made me laugh|couldn['’]?t stop laughing|funniest (?:line|scene|part|moment))\b/i
const story =
  /\b(?:will|would|could|had|means?|explains?|clue|foreshadow\w*|hidden|secret\w*|actually|alive|dead|killed|surviv\w*|realiz\w*|hint\w*|dream\w*|become\w*|knew|plan\w*|future|universe|timeline|powers?|real reason|pretend\w*|return\w*|backs? in time|villain|betray\w*)\b/i
const meta =
  /\b(?:ratings?|box office|watched|actors?|casting|theaters?|budget|network|writers?|viewers?|fans?|people|cinema|ticket sales|production|director|marketing|rank\w*|favo[u]?rite|better|best|worst|for me|trailer|worth watching|my opinion|reddit|downvote|op|spoilers?|subreddit|thread|watching it|release date)\b|#\d/i
function category(s) {
  if (
    !/\b(?:not funny|no jokes?|wasn['’]?t funny|less funny|isn['’]?t funny|as many funny|funnier|more jokes|the humor|the humour)\b/i.test(
      s,
    ) &&
    (concreteHumor.test(s) ||
      (humor.test(s) &&
        /(?:\b(?:says?|said|seeing|when|doing|showing|wearing|singing|like a|yelling|trying|dancing|calling|impression|pretending)\b|["“].{6,}["”])/i.test(
          s,
        )))
  )
    return 'joke'
  if (meta.test(s)) return
  if (
    speculation.test(s) &&
    (story.test(s) ||
      /\b(?:my theory|theory is|i[’']m guessing|headcanon|my guess|i suspect|i predict|theorize|i bet)\b/i.test(
        s,
      ))
  )
    return 'theory'
  if (question.test(s)) {
    // A reply like “Does that sound right?” has no usable subject on its own.
    if (
      /^(?:does|did|is|was|how|why|would|could|can) (?:that|this|it|he|she|they)\b/i.test(s) &&
      !/\s[A-Z][a-z]{2,}/.test(s) &&
      !story.test(s)
    )
      return
    return 'question'
  }
  if (
    stance(s) ||
    reason.test(s) ||
    /\b(?:preferred|disagree|expected|wish|instead|should have)\b/i.test(s)
  )
    return 'reaction'
}

// Preserve punchlines and reasons alongside the opinion. Quote only short
// fragments, never entire comments, and avoid completing cut-off thoughts.
function excerpt(line, whole) {
  const clean = line
    .replace(/^[\s#*"'“”]+|[\s*"'“”]+$/g, '')
    .replace(/\*+/g, '')
    .trim()
  const words = clean.split(/\s+/)
  if (
    words.length < 4 ||
    words.length > 23 ||
    clean.length > 152 ||
    !/[a-z]{3}/i.test(clean) ||
    normalize(clean) === normalize(whole) ||
    unsafe.test(clean) ||
    /^\W*(?:yes|no|same|this|he|she|it|they|i agree|exactly|also|but|and|that's|that was|i mean|well)\b/i.test(
      clean,
    )
  )
    return
  return '“' + clean.replace(/[“”"]/g, '’') + '”'
}
// Transform explicit claims and opinion clauses before falling back to a
// short excerpt. Keep the clue with a prediction and the setup with a joke.
function lower(s) {
  return s.replace(/^(The|A|An|His|Her|Their|Some|When|If|That|This) /, (v) => v.toLowerCase())
}
function detail(s) {
  const t = s.trim().replace(/[.!?]+$/, '')
  if (
    t.length < 13 ||
    t.length > 125 ||
    /[.!?]\s/.test(t) ||
    t.split(/\s+/).length > 20 ||
    unsafe.test(t) ||
    /\b(?:i|me|my|we|you|us|our|your|op|lol|lmao)\b|[;*#]|\.{2,}/i.test(t) ||
    /^(?:he|she|they|it|but|and|that|which|this|there|what about|yeah|also)\b/i.test(t)
  )
    return
  return lower(t)
}
function describe(line, kind, whole, season, previous) {
  const s = line.replace(/^(?:honestly|personally|in my opinion|for me)[, ]+/i, '').trim()
  if (s.length < 22 || /\.{3,}\s*$/.test(s)) return
  if (kind === 'theory') {
    const assertion = s.replace(
      /^(?:(?:my )?(?:theory|guess|headcanon) is (?:that )?|i (?:think|believe|suspect|bet|reckon|predict|thought|feel) (?:that )?|i['’]m guessing |maybe |perhaps |what if |i wonder if )/i,
      '',
    )
    const claim = detail(assertion)
    if (claim && s !== assertion) return 'One theory is that ' + claim + '.'
    const clue = previous && detail(previous.replace(/^so[,]? /i, ''))
    const prediction = assertion.match(/^(?:that['’]s|that is|this is|that['’]ll be) how (.+)$/i)
    if (clue && prediction && detail(prediction[1]))
      return (
        'A fan points out that ' + clue + ' and wonders if that’s how ' + detail(prediction[1]) + '.'
      )
    if (claim && /\b(?:might|could|probably|perhaps|may)\b/i.test(claim))
      return 'One suggestion is that ' + claim + '.'
    if (!claim && /^(?:i['’]m guessing |i (?:suspect|think) )?(?:that|it|this|he|she|they)\b/i.test(s))
      return
  }
  if (kind === 'joke') {
    const call = s.match(
      /^(?:and )?(.+?) (?:was|is|felt like) (?:a |another |an |the )?(?:great |funny |nice |clever |little )*(?:callback|reference)(?: (?:to|from) (.+))?[.!]*$/i,
    )
    if (call && detail(call[1]))
      return (
        'A fan spotted a callback in ' +
        detail(call[1]) +
        (call[2] && detail(call[2]) ? ' and linked it to ' + detail(call[2]) : '') +
        '.'
      )
    const joke = s.match(
      /^(?:.*? (?:and|but) )?(.+?) (?:was|is) (?:always |so |really |absolutely )?(?:funny|hilarious|comedy gold)[.!]*$/i,
    )
    if (joke && detail(joke[1])) return 'What made one fan laugh was ' + detail(joke[1]) + '.'
    const laugh = s.match(
      /^(?:i |we )?(?:laughed|lost it|cracked up|couldn['’]t stop laughing) (?:at |when )(.+)$/i,
    )
    if (laugh && detail(laugh[1]))
      return 'One fan laughed ' + (/\bwhen\b/i.test(s) ? 'when ' : 'at ') + detail(laugh[1]) + '.'
    const line = s.match(/["“]([^"“”]{14,105})["”]/)?.[1]
    if (
      line &&
      !/callback|reference/i.test(s) &&
      !/\b(?:went|said|says?|was|and|or|the|a|his|her|when)$/i.test(line) &&
      line.split(/\s+/).length >= 6
    )
      return excerpt(line, whole)
  }
  if (kind === 'reaction') {
    const opinion = s.match(
      /^I (?:really |absolutely |just )?(loved|enjoyed|liked|hated|disliked|expected|wish|preferred|did not like|didn['’]t like) (.+)$/i,
    )
    if (opinion && detail(opinion[2]))
      return (
        'One fan ' +
        (opinion[1].toLowerCase() === 'wish' ? 'wished' : opinion[1].toLowerCase()) +
        ' ' +
        detail(opinion[2]) +
        '.'
      )
    const sentiment = s.match(
      /^(?:I (?:thought|think|found|feel|felt) (?:that )?)?(.+?) (was|were|felt|seemed|is) ((?:just |absolutely |so |too |really )?(?:rushed|slow|great|boring|confusing|terrible|perfect|excellent|brilliant|amazing|incredible|disappointing|a letdown|unnecessary|a mistake|frustrating|satisfying|the best|the worst)\b.*)$/i,
    )
    if (
      sentiment &&
      detail(s) &&
      sentiment[1].length < 66 &&
      !/\b(?:it|they|he|she|that|this|what|how|why)\b/i.test(sentiment[1])
    )
      return 'One fan found ' + lower(sentiment[1]) + ' ' + sentiment[3].replace(/[.!?]+$/, '') + '.'
    const short = shortReaction(s, season)
    if (short && short.length > 32 && !reason.test(s)) return short
  }
  if (kind === 'question') {
    const q = s.match(/^Did anyone else (?:think|feel) (?:that )?(.{16,110})\?$/i)
    if (q && detail(q[1])) return 'One fan asked whether ' + detail(q[1]) + '.'
    const ask = s.match(
      /^(Why|How|When|Where) (did|does|would|could|can|will|was|is|are|were) (.{13,110})\?$/i,
    )
    if (ask && detail(ask[3])) return 'A fan asks, “' + s + '”'
    if (
      !/^(why|how|what|should|could|would|which|is|does|did|do|was|where|when|anyone|can|who|are)\b/i.test(
        s,
      )
    )
      return
  }
  const quote = excerpt(s, whole)
  if (quote) return quote
  if (kind === 'reaction') {
    const fragment = excerpt(
      s.replace(
        /^(?:i (?:really |absolutely )?(?:thought|think|feel|believe)(?: that)? |to me, |(?:my )?(?:favorite|favourite|best) (?:part|moment|scene) (?:is|was) (?:when )?)/i,
        '',
      ),
      whole,
    )
    return fragment || shortReaction(s, season)
  }
}

function choose(row, season) {
  if (unsafe.test(row.text)) return
  const lines = Array.from(sentences.segment(row.text), (s) => s.segment.trim())
  const options = []
  for (const [i, line] of lines.entries()) {
    const kind = category(line)
    if (!kind || line.length < 14) continue
    const pairs = [line]
    if (lines[i + 1] && (reason.test(lines[i + 1]) || kind === 'joke') && !meta.test(lines[i + 1]))
      pairs.push(line + ' ' + lines[i + 1])
    if (i && kind === 'joke' && !meta.test(lines[i - 1])) pairs.push(lines[i - 1] + ' ' + line)
    for (const passage of pairs) {
      const text = describe(passage, kind, row.text, season, lines[i - 1])
      if (
        !text ||
        unsafe.test(text) ||
        normalize(text).includes(normalize(row.text)) ||
        tokens(text).size < 2
      )
        continue
      const score =
        (kind === 'reaction' ? 0 : 2) +
        Number(!text.startsWith('“')) * 0.85 +
        Number(kind === 'joke' && concreteHumor.test(text)) * 0.85 +
        (reason.test(text) ? 0.7 : 0) +
        Number(/\s[A-Z][a-z]+/.test(text)) * 0.3 +
        Math.min(text.length / 110, 1)
      options.push({ text, kind, score, passage, side: stance(passage) })
    }
  }
  return options.sort((a, b) => b.score - a.score)[0]
}

// Embed just one candidate per comment once. Only this request keeps the
// original passages and vectors. The browser receives the combined findings.
export async function analyzeThread(rows, thread, sub, movie, season, embed = encode) {
  const sample = screenedComments(rows, thread, sub, season, 72)
  const rules = topicRules(movie)
  const facts = sample.map((row) => {
    const candidate = choose(row, season)
    return {
      ...candidate,
      thread,
      id: row.id,
      parent: row.parent,
      key: normalize(row.text),
      labels: rules.filter(([, matches]) => matches(row.text)).map(([label]) => label),
      subjects: rules
        .filter(([, matches]) => candidate && matches(candidate.passage))
        .map(([label]) => label),
    }
  })
  const candidates = facts.filter((f) => f.text)
  if (!candidates.length) return facts
  const keys = Object.keys(prompts)
  const vectors = await embed([
    ...keys.map((k) => movie.title + '. ' + prompts[k]),
    ...candidates.map((c) => c.passage),
  ])
  for (const [i, f] of candidates.entries()) {
    f.vector = vectors[keys.length + i]
    f.terms = tokens(f.passage)
    f.score += dot(f.vector, vectors[keys.indexOf(f.kind)]) * 2.4 + 0.25 * Number(f.subjects.length > 0)
  }
  return facts
}

// Connect frequent topics across the full sample, including comments which
// have no short passage suitable for a highlight.
function overview(all, topics) {
  const entries = topics.map(({ label, count }) => {
    const hits = all.filter((f) => f.labels.includes(label))
    const threads = new Set(hits.map((f) => f.thread)).size
    return { label, count, hits, threads }
  })
  const first = entries.sort((a, b) => b.threads - a.threads || b.count - a.count)[0]
  if (!first) return
  const related = entries
    .slice(1)
    .map((t) => ({ ...t, n: first.hits.filter((f) => f.labels.includes(t.label)).length }))
    .sort((a, b) => b.n - a.n)[0]
  const where = first.threads > 1 ? ' across ' + first.threads + ' threads' : ''
  const main = first.count + ' comments' + where + ' mentioned ' + first.label
  if (related?.n >= 2)
    return main + ', and ' + related.n + ' of those also brought up ' + related.label + '.'
  if (first.threads > 1) return main + '.'
}
function point(f) {
  return indexed({ text: f.text, thread: f.thread }, f.vector)
}
function sameClaim(a, b, similarity, shared) {
  if (
    a.kind !== b.kind ||
    a.side !== b.side ||
    /\b(?:never|not|no|isn['’]t|wouldn['’]t|didn['’]t|can['’]t)\b/i.test(a.passage) !==
      /\b(?:never|not|no|isn['’]t|wouldn['’]t|didn['’]t|can['’]t)\b/i.test(b.passage)
  )
    return false
  return (
    normalize(a.text) === normalize(b.text) ||
    (similarity >= 0.78 && shared >= 3 && shared >= Math.min(a.terms.size, b.terms.size) * 0.6)
  )
}
export function combineThreads(batches) {
  const seen = new Set()
  const all = batches.flat().filter((f) => !seen.has(f.key) && seen.add(f.key))
  if (all.length < 3) return
  const counts = new Map()
  for (const f of all)
    for (const label of new Set(f.labels)) counts.set(label, (counts.get(label) || 0) + 1)
  const topics = [...counts]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({ label, count }))
  const candidates = all.filter((f) => f.vector).sort((a, b) => b.score - a.score)
  const groups = [],
    pairs = []
  for (const f of candidates) {
    let group
    for (const g of groups) {
      const a = g.first
      if (a.kind !== f.kind || a.side !== f.side) continue
      const shared = overlap(a.terms, f.terms)
      const sim = shared >= 3 ? dot(a.vector, f.vector) : 0
      if (sameClaim(a, f, sim, shared)) {
        group = g
        break
      }
    }
    if (group) group.members.push(f)
    else groups.push({ first: f, members: [f] })
  }
  for (const [i, g] of groups.entries()) {
    const a = g.first
    for (const h of groups.slice(i + 1)) {
      const b = h.first
      const linked =
        a.thread === b.thread && ((a.id && a.id === b.parent) || (b.id && b.id === a.parent))
      const opposed = a.kind === 'reaction' && b.kind === 'reaction' && a.side * b.side === -1
      const answer =
        linked &&
        ((a.kind === 'question' && a.id === b.parent && b.kind !== 'question') ||
          (b.kind === 'question' && b.id === a.parent && a.kind !== 'question')) &&
        ![a.kind, b.kind].includes('joke')
      if (!opposed && !answer) continue
      const shared = overlap(a.terms, b.terms)
      const topic = a.subjects.find((s) => b.subjects.includes(s))
      if (!answer && !topic && shared < 2) continue
      const sim = dot(a.vector, b.vector)
      const sameSubject =
        (sim >= 0.5 && shared >= 2) ||
        (topic && topic.startsWith('the ') && sim > 0.4 && (shared > 0 || linked))
      if (!answer && !(opposed && sameSubject)) continue
      const ask = a.kind === 'question' ? a : b
      const reply = ask === a ? b : a
      const dispute =
        answer &&
        /\b(?:forced|out of place|unnecessary|rushed|overrated|bad|awkward|disappointing|too slow)\b/i.test(
          ask.passage,
        ) &&
        /\b(?:but|disagree|actually|on the contrary|instead|however)\b/i.test(reply.passage) &&
        positive.test(reply.passage)
      pairs.push({
        a,
        b,
        topic,
        kind: answer && !dispute ? 'question' : 'debate',
        score: sim + Number(linked) + 0.3 * Number(a.thread !== b.thread) + shared * 0.1,
      })
    }
  }
  const used = new Set(),
    items = []
  for (const pair of pairs.sort((a, b) => b.score - a.score)) {
    if (used.has(pair.a) || used.has(pair.b) || items.length >= 2) continue
    const list = pair.b.kind === 'question' ? [pair.b, pair.a] : [pair.a, pair.b]
    items.push({
      kind: pair.kind,
      topic: pair.topic,
      points: list.map(point),
      threads: [...new Set(list.map((c) => c.thread))],
      count: 2,
    })
    list.forEach((f) => used.add(f))
  }
  for (const kind of ['theory', 'joke', 'question', 'reaction']) {
    const list = groups.filter((g) => g.first.kind === kind && !used.has(g.first))
    const count = kind === 'question' ? 1 : kind === 'reaction' && items.length >= 3 ? 1 : 2
    for (let n = 0; n < count && list.length; n++) {
      const rank = ({ first: f, members }) =>
        Math.log2(members.length) * 3 +
        f.score +
        Number(![...used].some((u) => u.thread === f.thread)) * 0.65 -
        Math.max(0, ...[...used].map((u) => dot(u.vector, f.vector)))
      for (const group of list) group.rank = rank(group)
      list.sort((a, b) => b.rank - a.rank)
      const { first, members } = list.shift()
      used.add(first)
      items.push({
        kind,
        topic: first.subjects[0],
        points: [point(first)],
        threads: [...new Set(members.map((f) => f.thread))],
        count: members.length,
      })
    }
  }
  // Keep the overview short, but let the topic filters use other screened
  // findings from the same pass without retaining comments or embeddings.
  const more = groups
    .filter((g) => !used.has(g.first))
    .slice(0, 18)
    .map(({ first, members }) => ({
      kind: first.kind,
      topic: first.subjects[0],
      points: [point(first)],
      threads: [...new Set(members.map((f) => f.thread))],
      count: members.length,
    }))
  return {
    sampleSize: all.length,
    threadCount: new Set(all.map((f) => f.thread)).size,
    items,
    more,
    topics,
    overview: overview(all, topics),
  }
}
