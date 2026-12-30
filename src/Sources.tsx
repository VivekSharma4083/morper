import { useEffect, useState } from 'react'
import { ExternalLink, ChevronRight, Sparkles } from 'lucide-react'
import { matchFilms, wikiUrl, liveMovie, cover, type Hit, type LiveMovie, type Film } from './catalog'
type Source = { title: string; lead: string; plot: string; cast: string }
type Post = { title: string; sub: string; url: string }
function useRemote<T>(path: string, delay = 0) {
  const [result, set] = useState<T | null>()
  useEffect(() => {
    if (path === 'connections' && import.meta.env.MODE === 'hosted') return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const r = await fetch('/api/' + path, { signal: controller.signal })
        const data = r.ok ? await r.json() : null
        if (!controller.signal.aborted) set(data)
      } catch {
        if (!controller.signal.aborted) set(null)
      }
    }, delay)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [path])
  return result
}
function Article({ id }: { id: string }) {
  const source = useRemote<Source>('article?id=' + id)
  if (!source)
    return (
      <p>
        {source === null ? 'Wikipedia text is unavailable for this title.' : 'Looking up the article…'}
      </p>
    )
  return (
    <div className="sourceText">
      <h3>{source.title}</h3>
      <p>{source.lead}</p>
      {source.plot && (
        <details>
          <summary>Plot summary</summary>
          <p>{source.plot}</p>
        </details>
      )}
      {source.cast && (
        <details>
          <summary>Cast & character notes</summary>
          <p>{source.cast}</p>
        </details>
      )}
      <a className="ref" href={wikiUrl(source.title) + '#Cast'} target="_blank" rel="noreferrer">
        Full article & cast <ExternalLink />
      </a>
      <small>
        Excerpts from{' '}
        <a href={wikiUrl(source.title)} target="_blank" rel="noreferrer">
          Wikipedia contributors
        </a>{' '}
        ·{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
          CC BY-SA 4.0
        </a>{' '}
        · Some sections shortened
      </small>
    </div>
  )
}
export function ExtendedSearch({
  query,
  seriesOnly,
  exclude,
  select,
  submit,
}: {
  query: string
  seriesOnly: boolean
  exclude: string[]
  select: (film: LiveMovie) => void
  submit: boolean
}) {
  const all = useRemote<Hit[]>(
    'search?q=' + encodeURIComponent(query) + (seriesOnly ? '&kind=series' : ''),
    450,
  )
  const curated = seriesOnly ? [] : matchFilms(query)
  const hits = all?.filter(
    (h) =>
      !exclude.includes(liveMovie(h).id) &&
      (h.kind === 'series' || !curated.some((f) => f.wiki === h.wiki)),
  )
  useEffect(() => {
    if (submit && hits?.[0]) select(liveMovie(hits[0]))
  }, [submit, all])
  return (
    <div className="external">
      <div className="eyebrow">
        <Sparkles /> On-demand guides
      </div>
      {hits?.length ? (
        <>
          {hits.map((h) => (
            <button key={liveMovie(h).id} onClick={() => select(liveMovie(h))}>
              <img
                alt=""
                src={cover(liveMovie(h))}
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith('/mark.svg')) e.currentTarget.src = '/mark.svg'
                }}
              />
              <span>
                {h.title}
                <small>
                  {h.kind === 'series' ? 'Series' : 'Movie'} · {h.description}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </>
      ) : (
        <p>
          {all === undefined
            ? 'Finding more titles…'
            : all === null
              ? 'Search is temporarily unavailable. Try again in a minute.'
              : all.length
                ? 'All matches are listed above.'
                : 'No title found. Try the original title or include the release year.'}
        </p>
      )}
    </div>
  )
}
function ApprovedPosts({ id }: { id: string }) {
  const posts = useRemote<Post[]>('reddit?id=' + id)
  if (!posts?.length) return null
  return (
    <>
      <h3>More from Reddit</h3>
      {posts.map((p) => (
        <a key={p.url} href={p.url} className="ref" target="_blank" rel="noreferrer">
          r/{p.sub} · {p.title}
          <ExternalLink />
        </a>
      ))}
    </>
  )
}
export function References({ film }: { film: Film }) {
  const connection = useRemote<{ configured: boolean }>('connections')
  const [show, toggle] = useState(false)
  return (
    <section className="sources">
      <h2>Explore sources</h2>
      <button className="back" aria-expanded={show} onClick={() => toggle(!show)}>
        Read Wikipedia excerpts <ChevronRight />
      </button>
      {show && <Article id={film.id} />}
      {connection?.configured && <ApprovedPosts id={film.id} />}
      <small>Curated guide</small>
    </section>
  )
}
