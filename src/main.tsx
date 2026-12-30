import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Compass,
  Drama,
  Flame,
  HelpCircle,
  Tv,
  Plug,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import {
  cover,
  featured,
  films,
  shows,
  isSeries,
  groups,
  matchFilms,
  scene,
  liveMovie,
  type LiveMovie,
  type Movie,
  type Mode,
} from './catalog'
import { LiveGuide } from './LiveGuide'
import { Connections } from './Connections'
import { Briefing } from './Briefing'
import { ExtendedSearch } from './Sources'

function useList(key: string) {
  const [list, set] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(value) ? value : []
    } catch {
      return []
    }
  })
  const change = (next: string[]) => {
    set(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Session only when storage is disabled. */
    }
  }
  return [list, change] as const
}
function Dialog({ children, close, label }: { children: ReactNode; close: () => void; label: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    node.querySelector('input')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      node.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="panel">
        <button className="round close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
const nav = [
  ['Discover', Compass],
  ['Web Series', Tv],
  ['Franchises', Layers],
  ['My List', Bookmark],
] as const
const modeNames = { larp: 'LARP Mode', catch: 'Catch-up Mode' }
function App() {
  const [saved, save] = useList('morper:saved')
  const [seen, mark] = useList('morper:seen')
  const [slide, move] = useState(0)
  const [query, search] = useState('')
  const [submit, submitFirst] = useState(false)
  const [profile, showProfile] = useState(false)
  const [route, update] = useState(location.hash.slice(1))
  const [modal, open] = useState<'search' | 'help' | Movie | null>(null)
  const [found, remember] = useState<Record<string, LiveMovie>>(() => {
    try {
      return JSON.parse(localStorage.getItem('morper:library') || '{}') || {}
    } catch {
      return {}
    }
  })
  const [lookupError, setLookupError] = useState(false)
  const profileBox = useRef<HTMLDivElement>(null)
  const [path, arg, mode] = route.split('/')
  const current = films.find((f) => f.id === arg) ?? shows.find((f) => f.id === arg) ?? found[arg]
  const seriesPage = path === 'WebSeries'
  useEffect(() => {
    try {
      localStorage.setItem(
        'morper:library',
        JSON.stringify(Object.fromEntries(Object.entries(found).filter(([id]) => saved.includes(id)))),
      )
    } catch {}
  }, [saved, found])
  useEffect(() => {
    setLookupError(false)
    if (path !== 'guide' || current || !/^[ws]\d+$/.test(arg)) return
    const abort = new AbortController()
    fetch((arg.startsWith('s') ? '/api/series?id=' : '/api/movie?id=') + arg.slice(1), {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error()
        const movie = liveMovie(await r.json())
        remember((old) => ({ ...old, [arg]: movie }))
      })
      .catch(() => {
        if (!abort.signal.aborted) setLookupError(true)
      })
    return () => abort.abort()
  }, [route, current])
  const group = groups.find((g) => g.title === arg)
  const home = !path || path === 'Discover'
  const film = featured[slide]
  function close() {
    submitFirst(false)
    open(null)
    search('')
    showProfile(false)
  }
  function go(to = 'Discover') {
    close()
    if (to === route) window.scrollTo(0, 0)
    location.hash = to
  }
  useEffect(() => {
    function onRoute() {
      update(location.hash.slice(1))
      close()
      window.scrollTo(0, 0)
    }
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('search')
        showProfile(false)
      }
      if (e.key === 'Escape') showProfile(false)
    }
    function outside(e: MouseEvent) {
      if (!profileBox.current?.contains(e.target as Node)) showProfile(false)
    }
    window.addEventListener('hashchange', onRoute)
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', outside)
    return () => {
      window.removeEventListener('hashchange', onRoute)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('click', outside)
    }
  }, [])
  useEffect(() => {
    document.title =
      (current?.title ?? (home ? 'Know the lore. Join the conversation.' : selected)) + ' — Morper'
  }, [route, current])
  function start(f: Movie, m: Mode) {
    go('guide/' + f.id + '/' + m)
  }
  function bookmark(f: Movie) {
    const active = saved.includes(f.id)
    return (
      <button
        className={'round save' + (active ? ' active' : '')}
        aria-label={(active ? 'Remove from My List: ' : 'Save to My List: ') + f.title}
        title={active ? 'Remove from My List' : 'Save to My List'}
        aria-pressed={active}
        onClick={() => save(active ? saved.filter((id) => id !== f.id) : [f.id, ...saved])}
      >
        <Bookmark fill={active ? 'currentColor' : 'none'} />
      </button>
    )
  }
  function modes(f: Movie, details = false) {
    return (
      <div className={'modes' + (details ? ' explain' : '')}>
        {(['larp', 'catch'] as Mode[]).map((m) => (
          <button className={m === 'larp' ? 'primary' : 'secondary'} key={m} onClick={() => start(f, m)}>
            {m === 'larp' ? <Drama /> : <Clapperboard />}
            <span>
              {modeNames[m]}
              {details && (
                <small>
                  {m === 'larp'
                    ? isSeries(f)
                      ? 'Pick a season for a recap, characters and episode guide. Includes spoilers.'
                      : 'Full story, characters, memes and fan debates. Includes spoilers.'
                    : isSeries(f)
                      ? 'Choose your next episode. Only earlier events are included.'
                      : 'What to know before watching. No spoilers for this movie.'}
                </small>
              )}
            </span>
            {details && <ChevronRight />}
          </button>
        ))}
        {!details && bookmark(f)}
      </div>
    )
  }
  function meta(f: Movie) {
    if ('pageid' in f) return <div className="meta">{f.description}</div>
    return (
      <div className="meta">
        <span>{f.year}</span>
        <i />
        {f.time}
        <i />
        {f.genre}
        <span className="rating">{f.rating}</span>
      </div>
    )
  }
  function cards(items: Movie[], row = false) {
    return (
      <div className={'cards' + (row ? ' rail' : '')}>
        {items.map((f) => (
          <article key={f.id}>
            <button className="tile" onClick={() => open(f)}>
              <div className="poster">
                <img
                  loading="lazy"
                  src={cover(f)}
                  alt=""
                  onError={(e) => (e.currentTarget.style.opacity = '0')}
                />
              </div>
              <strong>{f.title}</strong>
              <small>
                {f.year} · {f.genre.split(',')[0]}
              </small>
            </button>
            {bookmark(f)}
          </article>
        ))}
      </div>
    )
  }
  const groupsGrid = (
    <div className="groups">
      {groups.map((g) => (
        <button key={g.title} onClick={() => go('Franchises/' + g.title)}>
          <img loading="lazy" src={scene(films[g.image])} alt="" />
          <span>
            {g.title}
            <ChevronRight />
          </span>
        </button>
      ))}
    </div>
  )
  const result: Movie[] = [
    ...(seriesPage ? [] : matchFilms(query)),
    ...(seriesPage || query.trim()
      ? shows.filter((s) => s.title.toLowerCase().includes(query.trim().toLowerCase()))
      : []),
  ]
  const selected = home
    ? 'Discover'
    : path === 'MyList'
      ? 'My List'
      : seriesPage || (current && isSeries(current))
        ? 'Web Series'
        : path
  return (
    <>
      <header>
        <div className="wrap bar">
          <button onClick={() => go()} className="brand">
            <img src="/mark.svg" alt="" />
            Morper
          </button>
          <nav>
            {nav.map(([name, Icon]) => (
              <button
                className={name === selected ? 'on' : ''}
                key={name}
                onClick={() => go(name.replace(' ', ''))}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <button
            className="search"
            onClick={() => open('search')}
            aria-label={seriesPage ? 'Search web series' : 'Search movies and series'}
          >
            <Search />
            <span>{seriesPage ? 'Search series…' : 'Movies & series…'}</span>
            <kbd>{navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <div className="profile" ref={profileBox}>
            <button
              aria-expanded={profile}
              aria-label="Profile menu"
              onClick={() => showProfile(!profile)}
            >
              <svg className="avatar" viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="20" fill="#c8aaff" />
                <path
                  d="M4 32c1-13 6-22 15-22 10 0 14 8 17 22l-5-2-3 5-6-3-5 4-5-5-5 3Z"
                  fill="#261939"
                  transform="rotate(-12 20 20)"
                />
                <g transform="rotate(-12 20 20)" fill="#faf1ff">
                  <ellipse cx="18" cy="20" rx="2.4" ry="4" />
                  <ellipse cx="26" cy="20" rx="2.4" ry="4" />
                </g>
              </svg>
              <ChevronDown />
            </button>
            {profile && (
              <aside>
                <strong>Local profile</strong>
                <small>Saved on this device</small>
                <button onClick={() => go('MyList')}>
                  <Bookmark />
                  My List ({saved.length})
                </button>
                {import.meta.env.MODE !== 'hosted' && (
                  <button onClick={() => go('connections')}>
                    <Plug />
                    Connections
                  </button>
                )}
                <button
                  onClick={() => {
                    showProfile(false)
                    open('help')
                  }}
                >
                  <HelpCircle />
                  How Morper works
                </button>
              </aside>
            )}
          </div>
        </div>
      </header>
      <main>
        {home ? (
          <>
            <section className="hero" aria-label="Movie spotlight">
              <div
                className="backdrop"
                key={film.id}
                style={{ backgroundImage: 'url(' + scene(film) + ')' }}
              />
              <div className="wrap stage">
                <div className="copy">
                  <div className="eyebrow">
                    <Sparkles size={17} fill="currentColor" />
                    Spotlight
                  </div>
                  <h1 className={film.title.length > 20 ? 'long' : ''}>{film.title}</h1>
                  {meta(film)}
                  <p>{film.intro}</p>
                  {modes(film)}
                </div>
                <div className="controls">
                  <div className="dots">
                    {featured.map((f, i) => (
                      <button
                        aria-label={'Show ' + f.title}
                        key={f.id}
                        className={i === slide ? 'selected' : ''}
                        onClick={() => move(i)}
                      />
                    ))}
                  </div>
                  <div className="arrows">
                    <button
                      className="round"
                      aria-label="Previous movie"
                      onClick={() => move((slide + featured.length - 1) % featured.length)}
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      className="round"
                      aria-label="Next movie"
                      onClick={() => move((slide + 1) % featured.length)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
              </div>
            </section>
            <div className="wrap shelves">
              <section>
                <div className="heading">
                  <h2>
                    <Flame />
                    Trending Now
                  </h2>
                  <button onClick={() => go('Trending')}>
                    View all <ArrowRight />
                  </button>
                </div>
                {cards(films.slice(0, 6), true)}
              </section>
              <section>
                <div className="heading">
                  <h2>
                    <Tv />
                    Popular Web Series
                  </h2>
                  <button onClick={() => go('WebSeries')}>
                    View all <ArrowRight />
                  </button>
                </div>
                {cards(shows.slice(0, 6), true)}
              </section>
              <section>
                <div className="heading">
                  <h2>
                    <Layers />
                    Explore Franchises
                  </h2>
                  <button onClick={() => go('Franchises')}>
                    View all <ArrowRight />
                  </button>
                </div>
                {groupsGrid}
              </section>
              <section>
                <div className="heading">
                  <h2>
                    <Clapperboard />
                    More to Explore
                  </h2>
                </div>
                {cards(films.slice(6), true)}
              </section>
            </div>
          </>
        ) : path === 'connections' && import.meta.env.MODE !== 'hosted' ? (
          <Connections />
        ) : path === 'guide' && !current ? (
          <div className="reader empty">
            <h2>
              {lookupError || !/^[ws]\d+$/.test(arg) ? 'Title unavailable' : 'Finding your title…'}
            </h2>
            <button onClick={() => go()}>Back to Discover</button>
          </div>
        ) : path === 'guide' && current && 'pageid' in current ? (
          <LiveGuide
            key={route}
            film={current}
            mode={mode === 'larp' ? 'larp' : 'catch'}
            seen={seen}
            mark={mark}
            back={() => go(isSeries(current) ? 'WebSeries' : 'Discover')}
            bookmark={bookmark(current)}
            switchMode={(m) => start(current, m)}
          />
        ) : path === 'guide' && current && 'plot' in current ? (
          <Briefing
            key={route}
            film={current}
            mode={mode === 'larp' ? 'larp' : 'catch'}
            seen={seen}
            mark={mark}
            back={() => go()}
            bookmark={bookmark(current)}
            switchMode={(m) => start(current, m)}
          />
        ) : (
          <div className="wrap page">
            <button className="back" onClick={() => go(group ? 'Franchises' : 'Discover')}>
              <ArrowLeft />
              {group ? 'Franchises' : 'Discover'}
            </button>
            {seriesPage ? (
              <>
                <div className="heading seriesHeading">
                  <h1>Web Series</h1>
                  <button className="secondary" onClick={() => open('search')}>
                    <Search />
                    Find a series
                  </button>
                </div>
                {cards(shows)}
                <p className="provider">
                  Series data and artwork from{' '}
                  <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">
                    TVmaze
                  </a>
                  .
                </p>
              </>
            ) : path === 'Franchises' ? (
              <>
                <h1>{group?.title ?? 'Franchises'}</h1>
                {group ? cards(group.ids.map((i) => films[i])) : groupsGrid}
              </>
            ) : path === 'MyList' ? (
              <>
                <h1>My List</h1>
                {saved.length ? (
                  cards(
                    saved
                      .map(
                        (id) =>
                          films.find((f) => f.id === id) ?? shows.find((f) => f.id === id) ?? found[id],
                      )
                      .filter(Boolean),
                  )
                ) : (
                  <div className="empty">
                    <Bookmark />
                    <h2>Save your first title</h2>
                    <p>Bookmark a movie or series to keep it here.</p>
                    <button className="primary" onClick={() => go()}>
                      Discover movies
                    </button>
                  </div>
                )}
                {seen.length > 0 && (
                  <section className="watched">
                    <h2>Already watched</h2>
                    <p>These titles are skipped in your Catch-up guides. Select one to remove it.</p>
                    {seen.map((t) => (
                      <button className="chip" key={t} onClick={() => mark(seen.filter((s) => t !== s))}>
                        {t}
                        <X />
                      </button>
                    ))}
                  </section>
                )}
              </>
            ) : (
              <>
                <h1>Trending Now</h1>
                {cards(films)}
              </>
            )}
          </div>
        )}
      </main>
      <footer className="wrap">
        <span>Morper &nbsp; · &nbsp; Know the lore. Join the conversation.</span>
        <button onClick={() => open('help')}>About & sources</button>
      </footer>
      {modal && (
        <Dialog close={close} label={typeof modal === 'string' ? modal : modal.title}>
          {modal === 'search' ? (
            <div className="searchBox">
              <label>
                <Search />
                <input
                  autoFocus
                  placeholder={seriesPage ? 'Search web series' : 'Search movies, series or characters'}
                  value={query}
                  onChange={(e) => {
                    submitFirst(false)
                    search(e.target.value)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (result.length) open(result[0])
                      else submitFirst(true)
                    }
                  }}
                />
              </label>
              <div className="searchResults">
                {!!result.length && (
                  <div className="eyebrow">{query ? 'Guides' : 'Popular searches'}</div>
                )}
                {result.map((f) => (
                  <button key={f.id} onClick={() => open(f)}>
                    <img src={cover(f)} alt="" />
                    <span>
                      {f.title}
                      <small>
                        {isSeries(f) ? 'Series' : 'Movie'} · {f.year} · {f.genre}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
                {query.trim() && (
                  <ExtendedSearch
                    key={query}
                    seriesOnly={seriesPage}
                    exclude={result.map((f) => f.id)}
                    query={query}
                    submit={submit}
                    select={(movie) => {
                      submitFirst(false)
                      remember((old) => ({ ...old, [movie.id]: movie }))
                      open(movie)
                    }}
                  />
                )}
              </div>
            </div>
          ) : modal === 'help' ? (
            <div className="pad about">
              <h2>How Morper works</h2>
              <h3>
                <Drama /> LARP Mode
              </h3>
              <p>
                Get the whole story and join the conversation. Full spoilers are behind a confirmation.
                Theories are interpretations, not facts.
              </p>
              <h3>
                <ShieldCheck /> Catch-up Mode
              </h3>
              <p>
                Tell us what you’ve seen. We’ll skip familiar films and show how the others connect,
                without giving away your next movie or episode.
              </p>
              <h3>About the collection</h3>
              <p>
                Trending Now features curated guides. For other movies, Morper uses AI to select relevant
                passages from Wikipedia and connect earlier titles through Wikidata. Web series guides
                use season and episode data from{' '}
                <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">
                  TVmaze
                </a>
                . Internet Buzz uses Wikipedia and Stack Exchange. The meme gallery checks public Imgflip
                tags and Memegen for matches. Morper processes images on its server when image analysis
                is available. Fan tags and AI explanations can be wrong. Reddit and Google searches open
                separately. Saved titles and viewing history stay in this browser.
              </p>
              <p>
                Artwork courtesy of{' '}
                <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
                  TMDB
                </a>
                and Wikipedia, with an AI-generated Dune banner. This product uses the TMDB API but is
                not endorsed or certified by TMDB.
              </p>
            </div>
          ) : (
            <>
              <div
                className="detailArt"
                style={{
                  backgroundImage: 'linear-gradient(transparent 40%,#16161e),url(' + scene(modal) + ')',
                }}
              />
              <div className="pad detail">
                <div className="heading">
                  <h2>{modal.title}</h2>
                  {bookmark(modal)}
                </div>
                {meta(modal)}
                <p>
                  {'intro' in modal
                    ? modal.intro
                    : 'Choose a mode to generate a guide from available sources.'}
                </p>
                {modes(modal, true)}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root')!)
if (import.meta.hot) import.meta.hot.data.root = root
root.render(<App />)
