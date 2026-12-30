import films from '../src/films.json' with { type: 'json' }
import { movieMemes, showMemes, otherMovies } from './meme-catalog.mjs'
import { cached } from './library.mjs'
import { templateSearch } from './buzz-sources.mjs'
import { visionInstalled, explainImage } from './local-vision.mjs'
import { discoverMemes } from './meme-discovery.mjs'
import { references } from './template-context.mjs'

export function buildGallery(movie, season, templates, posts = []) {
  const series = movie.kind === 'series'
  const film = series
    ? null
    : films.find((f) => movie.id === f.id || (movie.title === f.title && movie.year === f.year))
  const name = movie.title.toLowerCase() + '|' + movie.year
  const records = series ? showMemes[movie.pageid] : (movieMemes[film?.id] ?? otherMovies[name])
  const reviewed = (records || [])
    .filter((m) => !series || m.from <= season)
    .map(({ id, from, ...m }) => ({
      ...m,
      key: 'img-' + id,
      provider: 'Imgflip',
      url: 'https://imgflip.com/i/' + id,
      image: 'https://i.imgflip.com/' + id + '.jpg',
      ...(series && from > 1 ? { from } : {}),
    }))
  const live = templates.flatMap((t) => {
    if (!t.image) return []
    const ref = Object.hasOwn(references, t.template) ? references[t.template] : undefined
    if (ref?.from && (!series || season < ref.from)) return []
    const context =
      ref?.context ?? 'Memegen links this reaction to ' + movie.title + '. The caption is a fan example.'
    const joke =
      ref?.joke ??
      'This example uses the “' + t.headline + '” format. Read the panels in order — ' + t.caption
    return [
      {
        key: 'mg-' + t.template,
        name: t.headline,
        alt: t.caption,
        ...(ref?.from > 1 ? { from: ref.from } : {}),
        context,
        joke,
        image: t.image,
        provider: 'Memegen',
        url: t.source.url,
      },
    ]
  })
  // Never reintroduce a reviewed later-season image via a public tag.
  const known = new Set((records || []).map((m) => 'img-' + m.id))
  const found = posts.filter((post) => !known.has(post.key))
  return [...new Map([...reviewed, ...live, ...found].map((m) => [m.key, m])).values()]
}

export function createMemes(
  env,
  {
    searchPosts = discoverMemes,
    searchTemplates = templateSearch,
    available = visionInstalled,
    analyze = explainImage,
  } = {},
) {
  const lists = cached(90, 3600000)
  const explanations = cached(180, 12 * 3600000)
  return async (movie, season, explain, signal) => {
    const key = JSON.stringify([movie.kind, movie.id || movie.pageid, movie.title, movie.year, season])
    const list = await lists(key, async () => {
      const [catalog, posts] = await Promise.allSettled([
        searchTemplates(movie),
        searchPosts(movie, season),
      ])
      const memes = buildGallery(movie, season, catalog.value || [], posts.value || [])
      const partial = catalog.status === 'rejected' || posts.status === 'rejected'
      if (partial && !memes.length) throw Error('Source unavailable')
      return { memes, partial }
    }).catch(() => ({ memes: buildGallery(movie, season, []), partial: true }))
    const canAnalyze = (env.MORPER_LOCAL_VISION ?? env.MORPER_LOCAL_WRITER) !== 'off' && available()
    if (!explain) return { ...list, canAnalyze }
    const selected = list.memes.find((m) => m.key === explain)
    if (!selected) return null
    if (!canAnalyze) return { summary: null, reason: 'disabled' }
    const cacheKey = JSON.stringify([key, selected.image])
    return explanations(cacheKey, async () => {
      const report = await analyze(movie, season, selected, signal)
      if (!report) throw Error('Inconclusive')
      return report
    }).catch(() => ({ summary: null, reason: 'unavailable' }))
  }
}
