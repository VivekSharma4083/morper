export type Season = { number: number; year: number; episodes: number[] }

// Shared by the browser's watched list and the server's source selection.
// Only episode numbers cross the network before the viewer sets their boundary.
export function earlierSeasons(title: string, seasons: Season[], season: number, episode: number) {
  const groups = seasons.flatMap((s) => {
    if (s.number > season) return []
    const numbers = s.episodes.filter((n) => s.number < season || n < episode)
    if (!numbers.length) return []
    const suffix = s.number === season ? ' · through E' + numbers.at(-1) : ''
    return [
      {
        number: s.number,
        title: title + ' · Season ' + s.number + suffix,
        year: s.year,
        wiki: 's' + s.number,
        numbers,
        optional: false,
      },
    ]
  })
  for (const group of groups.slice(0, -2)) group.optional = true
  return groups
}
