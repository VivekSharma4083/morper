import entries from './films.json'
import showEntries from './shows.json'
export const films = entries
export type Film = (typeof films)[number]
export type Hit = {
  kind?: string
  url?: string
  genre?: string
  pageid: number
  wiki: string
  title: string
  image: string
  description: string
  year: string
}
export type LiveMovie = Hit & { id: string; genre: string }
export type Movie = Film | LiveMovie
export const liveMovie = (hit: Hit): LiveMovie => ({
  ...hit,
  id: (hit.kind === 'series' ? 's' : 'w') + hit.pageid,
  genre: hit.genre || hit.description.replace(/^\d{4} /, ''),
})
export const shows = showEntries.map(liveMovie)
export const isSeries = (item: Movie) => 'kind' in item && item.kind === 'series'
export type Mode = 'larp' | 'catch'
export const featured = [6, 0, 2, 3, 10].map((index) => films[index])
export const groups = [
  { title: 'Marvel', ids: [0, 7, 11, 5], image: 0 },
  { title: 'Dune', ids: [6, 9], image: 6 },
  { title: 'Spider-Man', ids: [2, 11], image: 2 },
  { title: 'Batman', ids: [4, 10], image: 4 },
]
export const cover = (film: Movie) =>
  'image' in film ? film.image || '/mark.svg' : 'https://image.tmdb.org/t/p/w500/' + film.poster + '.jpg'
export const scene = (film: Movie) =>
  'image' in film
    ? cover(film)
    : film.backdrop
      ? 'https://image.tmdb.org/t/p/w1280/' + film.backdrop + '.jpg'
      : film.id === 'dune2'
        ? '/arrakis.webp'
        : cover(film)
export const wikiUrl = (title: string) =>
  'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'))
export function matchFilms(query: string) {
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  if (query && !clean(query)) return []
  return films.filter((f) =>
    [f.title + ' ' + f.year, f.alias, f.genre, ...f.people.map((p) => p[0])].some((s) =>
      clean(s).includes(clean(query)),
    ),
  )
}
