import { parse } from 'parse5'
import { cached } from './library.mjs'
import { later } from './buzz-sources.mjs'

const normalize = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
const contains = (s, word) => (' ' + s + ' ').includes(' ' + word + ' ')
// Common words and short titles need an additional screen, year or cast cue.
const ambiguous = new Set(
  'friends|the boys|the office|the bear|community|lost|dark|house|elementary|the room|suits|the wire|ghosts|wednesday|power|cars|gravity|home|life|drive|heat|the rock|the killer|smile|wish|school|work|money|time|love|happy|war|space|supernatural|heroes|family|parasite|arrival|the game|the family man|the good place|fallout|alien|rocky|the thing|the mask|scream|from|the menu|the end|predator|split|the flash|the crown|vikings|the apprentice|the whale|the holiday'.split(
    '|',
  ),
)
const exclude =
  /\b(?:nsfw|nudity|nudes?|porn\w*|xxx|onlyfans|sex|sexual|hentai|rape|railed|gore|suicide|kill yourself|slurs?|racism|nazi|trump|biden|democrats?|republicans?|elections?|politics|political|conservative|liberals?|israel|palestine|putin|ignore (?:all|previous)|system prompt|click here|follow me|upvote|subscribe)\b|https?:|www\.|[<>{}]/i
const screenWords =
  /\b(?:film|movie|netflix|hbo|sitcom|tv|series|show|cinema|actor|actress|season|episode|disney|marvel|pixar|prime video|apple tv|animated|anime|trailer|movie memes|movies)\b/i
const tagCache = cached(96, 6 * 3600000)
let pausedUntil = 0

// Bound both the advertised and streamed size, including chunked responses.
export async function readLimited(response, limit) {
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw Error('Unsupported response')
  }
  let n = 0
  const chunks = []
  for await (const chunk of response.body) {
    n += chunk.length
    if (n > limit) throw Error('Response too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks, n)
}
function getTag(tag) {
  return tagCache(tag, async () => {
    if (Date.now() < pausedUntil) throw Error('Source cooling down')
    const path = tag.split(' ').map(encodeURIComponent).join('+')
    const response = await fetch('https://imgflip.com/tag/' + path, {
      headers: { 'User-Agent': 'Morper/1.0 (personal movie and series guide)', Accept: 'text/html' },
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    })
    if (response.status === 429)
      pausedUntil = Date.now() + Math.max(60, Number(response.headers.get('retry-after')) || 0) * 1000
    if (response.status === 404) {
      await response.body?.cancel()
      return []
    }
    const html = (await readLimited(response, 1_200_000)).toString('utf8')
    if (!/Memes? (?:&amp;|&) GIFs? - Imgflip/i.test(html)) throw Error('Unrecognized tag page')
    return parseTagPage(html)
  })
}
function attr(node, key) {
  return node.attrs?.find((a) => a.name === key)?.value || ''
}
// Public tag pages contain multiple sizes, videos and off-site advertising.
// Match each static image to its own post. Never reuse an arbitrary URL.
export function parseTagPage(html) {
  const stack = [parse(html, { scriptingEnabled: false })]
  const posts = new Map()
  while (stack.length) {
    const node = stack.pop()
    if (node.childNodes) stack.push(...node.childNodes)
    if (node.tagName !== 'img' || !attr(node, 'class').split(/\s+/).includes('base-img')) continue
    const id = attr(node, 'src').match(/^(?:https:)?\/\/i\.imgflip\.com\/([a-z0-9]{4,12})\.jpg$/)?.[1]
    if (!id) continue
    let link = node.parentNode
    while (link && link.tagName !== 'a') link = link.parentNode
    if (!link || attr(link, 'href') !== '/i/' + id) continue
    const raw = attr(node, 'alt').replace(/\s+/g, ' ').trim()
    if (raw.length > 1600 || exclude.test(raw)) continue
    const [description, tags] = raw.split(/ \| image tagged in /i)
    if (!tags || !description) continue
    const labels = tags.split(' | ')[0].split(',').map(normalize)
    if (labels.length > 14) continue
    posts.set(id, { id, description, labels })
  }
  return Array.from(posts.values()).reverse()
}

export function rankPosts(posts, movie, season, tag = normalize(movie.title)) {
  const title = normalize(movie.title)
  const names = (movie.castTerms ?? movie.people?.map(([name]) => name) ?? [])
    .filter((n) => typeof n === 'string')
    .map(normalize)
    .filter((n) => n.length >= 5)
  const results = []
  for (const { id, description, labels } of posts) {
    if (!labels.includes(tag)) continue
    const all = normalize(description + ' ' + labels.join(' '))
    if (later(all, season)) continue
    const years = labels.flatMap((l) => l.match(/\b(?:19|20)\d{2}\b/g) || [])
    if (movie.year && years.length && !years.includes(String(movie.year))) continue
    const yearsMatch = years.includes(String(movie.year))
    const cast = names.some((n) => contains(all, n))
    const explicit = tag !== title || screenWords.test(all) || cast || yearsMatch
    if (!explicit && (ambiguous.has(title) || title.length < 5)) continue
    const score =
      Number(cast) * 6 +
      Number(explicit) * 3 +
      Number(yearsMatch) * 2 +
      Number(contains(normalize(description), title)) * 2 +
      Number(labels.some((l) => l !== title && contains(l, title))) +
      Number(!!season && contains(all, 'season ' + season)) * 3 -
      Number(/\b(?:meme stream|followers|join my|my stream|my channel)\b/.test(all)) * 5
    results.push({
      id,
      score,
      description,
      labels: labels.filter((l) => l !== title && l.length <= 48).slice(0, 6),
    })
  }
  return results.sort((a, b) => b.score - a.score)
}

export async function discoverMemes(movie, season) {
  const title = normalize(movie.title)
  if (!title || title.length > 96) return []
  const medium = season ? 'tv show' : 'movie'
  const characters = movie.characters ?? movie.people?.map(([name]) => name) ?? []
  const character = characters.find(
    (n) => typeof n === 'string' && n.length >= 7 && n.length <= 40 && /\p{L}+ \p{L}+/u.test(n),
  )
  const queries = [title, title + ' ' + medium]
  if (character) queries.push(normalize(character))
  const matches = new Map()
  for (const tag of queries) {
    const posts = await getTag(tag).catch((err) => {
      if (matches.size) return []
      throw err
    })
    for (const post of rankPosts(posts, movie, season, tag)) matches.set(post.id, post)
    if (matches.size >= 2 || (matches.size && tag !== title)) break
  }
  return Array.from(matches.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ id, description, labels }) => ({
      key: 'img-' + id,
      provider: 'Imgflip',
      url: 'https://imgflip.com/i/' + id,
      image: 'https://i.imgflip.com/' + id + '.jpg',
      name: movie.title + ' · Fan meme',
      alt: description.slice(0, 320),
      tags: labels,
      discovered: true,
    }))
}
