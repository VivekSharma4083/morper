import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clapperboard,
  Drama,
  Eye,
  ShieldCheck,
  LoaderCircle,
  Sparkles,
  GitBranch,
  Users,
  MessagesSquare,
  ExternalLink,
  ChevronDown,
} from 'lucide-react'
import { cover, wikiUrl, type LiveMovie, type Mode } from './catalog'
import { keyOf } from './graph'
import { earlierSeasons, type Season } from './season'
import { BuzzShortcut, InternetBuzz } from './InternetBuzz'
import './live.css'

type Title = { title: string; year: number; wiki: string; optional: boolean }
type Episode = { number: number; name: string; summary: string; url: string }
type Edge = Title & {
  background: string
  event: string
  people: string
  topics: string[]
  episodes?: Episode[]
  link?: string
}
type Setup = { titles: Title[]; incomplete: boolean; movie: { qid?: string }; seasons?: Season[] }
type Result = { engine?: string; writerUnavailable?: boolean; creditsWiki?: string }
type Story = Result & {
  episodes?: Episode[]
  season?: number
  story: string[]
  sourceNotes?: string[]
  people: { name: string; actor: string; detail: string }[]
  notes: { s: string; source: string; label: string; sub?: string }[]
  posts: { title: string; url: string; sub: string }[]
  prompt: string
  limited: boolean
  quiz: string[]
}
type Context = Result & {
  basics: { overview: string[]; focus: string; cast: string[]; roles: { name: string; actor: string }[] }
  edges: Edge[]
}
type Props = {
  film: LiveMovie
  mode: Mode
  seen: string[]
  mark: (s: string[]) => void
  back: () => void
  bookmark: ReactNode
  switchMode: (m: Mode) => void
}

async function request<T>(film: LiveMovie, data: object, signal: AbortSignal): Promise<T> {
  const r = await fetch(
    '/api/guide?id=' + film.pageid + (film.kind === 'series' ? '&kind=series' : ''),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
      body: JSON.stringify(data),
      signal,
    },
  )
  const result = await r.json()
  if (!r.ok || !result) throw new Error(result?.error || 'Guide unavailable. Please try again.')
  return result
}
const levels = ['Quick', 'Standard', 'Deep dive']
function Progress({ text }: { text: string }) {
  return (
    <div className="progress" role="status">
      <LoaderCircle />
      {text}
    </div>
  )
}
export function LiveGuide({ film, mode, seen, mark, back, bookmark, switchMode }: Props) {
  const larp = mode === 'larp'
  const series = film.kind === 'series'
  const [rawSetup, setSetup] = useState<Setup>()
  const [season, pickSeason] = useState(0)
  const [episode, pickEpisode] = useState(0)
  const seasons = rawSetup?.seasons ?? []
  const selectedSeason = seasons.find((s) => s.number === season) ?? seasons[0]
  const selectedEpisode = selectedSeason?.episodes.includes(episode)
    ? episode
    : selectedSeason?.episodes[0]
  const setup =
    series && rawSetup && selectedSeason && selectedEpisode && !larp
      ? {
          ...rawSetup,
          titles: earlierSeasons(film.title, seasons, selectedSeason.number, selectedEpisode),
        }
      : rawSetup
  const [draft, edit] = useState(seen)
  const [level, depth] = useState(1)
  const [events, reveal] = useState(true)
  const [discussion, paste] = useState('')
  const [ready, setReady] = useState(false)
  const [result, show] = useState<Story | Context>()
  const [error, fail] = useState('')
  const [attempt, retry] = useState(0)
  const [watched, setWatched] = useState<string[]>([])
  const titles = setup?.titles ?? []
  const setStage = (active: boolean) => {
    fail('')
    show(undefined)
    setReady(active)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const abort = new AbortController()
    const signal = abort.signal
    async function run() {
      try {
        if (!ready) {
          if ((series || !larp) && !rawSetup) {
            const options = await request<Setup>(film, { mode, setup: true }, signal)
            if (!signal.aborted) setSetup(options)
          }
          return
        }
        const answer = await request<Story | Context>(
          film,
          {
            mode,
            level,
            season: selectedSeason?.number,
            episode: selectedEpisode,
            seen: watched,
            spoilers: larp || events,
            discussion: larp && level ? discussion : undefined,
          },
          signal,
        )
        if (!signal.aborted) show(answer)
      } catch (e) {
        if (!signal.aborted) fail(e instanceof Error ? e.message : 'Network unavailable')
      }
    }
    run()
    return () => abort.abort()
  }, [ready, attempt, level, events, watched])
  const start = () => {
    if (!larp) mark(draft)
    setWatched(titles.map(keyOf).filter((k) => draft.includes(k)))
    setStage(true)
  }
  const story = result && 'story' in result ? result : undefined
  const choices = larp
    ? ['Story & cast', 'Plus fan context', 'More details & quiz']
    : ['Short recap', 'Essential connections', series ? 'Earlier seasons too' : 'Earlier titles too']
  return (
    <div className="guidePage live">
      <div className="guideBanner">
        <div className="reader">
          <button className="back" onClick={back}>
            <ArrowLeft /> {series ? 'Web Series' : 'Discover'}
          </button>
          <div className="identity">
            <img
              src={cover(film)}
              alt=""
              onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
            />
            <div>
              <div className="eyebrow">
                {larp ? (
                  <>
                    <Drama /> LARP Mode
                  </>
                ) : (
                  <>
                    <Clapperboard /> Catch-up Mode
                  </>
                )}
              </div>
              <h1>{film.title}</h1>
              <p>
                {film.description}
                {series && ready && selectedSeason
                  ? ' · Season ' + selectedSeason.number + (larp ? '' : ' · Episode ' + selectedEpisode)
                  : ''}
              </p>
            </div>
            {bookmark}
          </div>
        </div>
      </div>
      <div className="reader">
        {!ready && (
          <div className="setup">
            {series && !setup && !error && <Progress text="Looking up seasons and episodes…" />}
            {series && setup && !seasons.length && (
              <p>No aired regular episodes are available for this series yet.</p>
            )}
            {series && selectedSeason && (
              <>
                <h2>{larp ? 'Which season should we cover?' : 'What are you watching next?'}</h2>
                <div className="seasonPickers">
                  <label>
                    Season
                    <select
                      value={selectedSeason.number}
                      onChange={(e) => {
                        pickSeason(Number(e.target.value))
                        pickEpisode(0)
                      }}
                    >
                      {seasons.map((s) => (
                        <option key={s.number} value={s.number}>
                          Season {s.number} · {s.year}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!larp && (
                    <label>
                      Episode
                      <select
                        value={selectedEpisode}
                        onChange={(e) => pickEpisode(Number(e.target.value))}
                      >
                        {selectedSeason.episodes.map((n) => (
                          <option key={n} value={n}>
                            Episode {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </>
            )}
            <div className={'notice ' + (larp ? 'caution' : '')}>
              {larp ? <Eye /> : <ShieldCheck />}
              <span>
                <b>
                  {series
                    ? larp
                      ? 'Full season spoilers'
                      : 'Your next episode stays hidden'
                    : larp
                      ? 'Full movie spoilers'
                      : 'No spoilers for ' + film.title}
                </b>
                <small>
                  {series
                    ? larp
                      ? 'Covers aired episodes of the selected season. Fan discussions can mention later seasons.'
                      : 'Only earlier regular episodes are included. Specials are skipped.'
                    : larp
                      ? 'The AI guide can reveal the ending. It will flag missing evidence.'
                      : 'Only earlier films can appear in your recap. Watched titles are saved in this browser.'}
                </small>
              </span>
            </div>
            {!series && !larp && !setup && !error && (
              <Progress text="Checking release dates and earlier films…" />
            )}
            {setup && !larp && (!series || selectedSeason) && (
              <>
                {titles.length > 0 ? (
                  <>
                    <div className="heading">
                      <h2>What have you seen?</h2>
                      <button
                        onClick={() => edit(draft.filter((s) => !titles.some((t) => keyOf(t) === s)))}
                      >
                        I’m new to this
                      </button>
                    </div>
                    <p>
                      {series
                        ? 'Select the parts you already know to skip them in your recap.'
                        : 'Skip the films you already know.'}
                    </p>
                    <div className="choices">
                      {titles.map((t) => {
                        const k = keyOf(t)
                        const checked = draft.includes(k)
                        return (
                          <button
                            className="chip"
                            key={k}
                            aria-pressed={checked}
                            onClick={() => edit(checked ? draft.filter((s) => s !== k) : [...draft, k])}
                          >
                            <span>{checked && <Check />}</span>
                            {t.title}
                            <small>{t.year}</small>
                          </button>
                        )
                      })}
                    </div>
                    <button
                      className="slider"
                      role="switch"
                      aria-checked={events}
                      onClick={() => reveal(!events)}
                    >
                      <span />
                      <span>
                        {series ? 'Reveal earlier episode events' : 'Reveal earlier movies’ events'}
                        <small>
                          {events
                            ? series
                              ? 'Earlier episodes may be spoiled.'
                              : 'Earlier films may be spoiled.'
                            : 'Show only cast and character names.'}
                        </small>
                      </span>
                    </button>
                  </>
                ) : (
                  <p>
                    {series
                      ? 'You’re at the beginning. Choose a later episode for a recap.'
                      : 'No earlier film was verified. We’ll build a spoiler-free introduction using film metadata.'}
                  </p>
                )}
                {setup.incomplete && (
                  <p>Some franchise links couldn’t be verified. The timeline may be incomplete.</p>
                )}
              </>
            )}
            {(larp || titles.length > 0) && (
              <>
                <h2>Briefing depth</h2>
                <div className="depths">
                  {levels.map((d, i) => (
                    <button
                      key={d}
                      className="depth"
                      aria-pressed={level === i}
                      onClick={() => depth(i)}
                    >
                      {d}
                      <small>{choices[i]}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {larp && level > 0 && (
              <details className="paste">
                <summary>Add a discussion excerpt (optional)</summary>
                <p>
                  Internet Buzz finds and summarizes fan discussions automatically. You can also include
                  an excerpt for this guide only.
                </p>
                <textarea
                  value={discussion}
                  onChange={(e) => paste(e.target.value)}
                  aria-label="Reddit excerpts"
                  placeholder={
                    series
                      ? 'Paste a discussion about this season…'
                      : 'Paste a discussion about this film…'
                  }
                  maxLength={3500}
                />
                <small>
                  {discussion.trim().length < 24
                    ? 'Use at least 24 characters.'
                    : discussion.length + ' / 3500'}
                </small>
              </details>
            )}
          </div>
        )}
        {error ? (
          <div className="notice caution retry" role="alert">
            {error}
            <button
              className="secondary"
              onClick={() => {
                fail('')
                retry(attempt + 1)
              }}
            >
              Retry
            </button>
          </div>
        ) : ready && !result ? (
          <Progress
            text={
              larp
                ? 'Reading sources and writing your briefing. This can take a minute…'
                : 'Connecting characters and building your spoiler-safe guide…'
            }
          />
        ) : null}
        {ready && result && (
          <>
            <div className="status">
              {larp ? <Eye /> : <ShieldCheck />}
              <span>
                {larp
                  ? 'Full spoilers'
                  : events && titles.length
                    ? series
                      ? 'Earlier episode spoilers only'
                      : 'Earlier film spoilers only'
                    : 'Spoiler-free'}{' '}
                · {result.engine ?? 'MiniLM'}{' '}
              </span>
              {larp && <BuzzShortcut />}
              <button onClick={() => setStage(false)}>Edit guide</button>
            </div>
            {'story' in result ? (
              <StoryGuide guide={result} film={film} level={level} />
            ) : (
              <ContextGuide
                guide={result}
                film={film}
                setup={setup!}
                seen={draft}
                mark={(value) => {
                  edit(value)
                  mark(value)
                }}
                events={events}
                extra={level === 2}
                expand={() => {
                  show(undefined)
                  depth(2)
                }}
              />
            )}
          </>
        )}
        {ready && larp && (
          <InternetBuzz
            film={film}
            season={selectedSeason?.number}
            episodes={
              story?.episodes ?? selectedSeason?.episodes.map((number) => ({ number, name: '' }))
            }
            characters={story?.people.map((p) => p.name)}
          />
        )}
        {ready && result && (
          <>
            {story && <Conversation guide={story} film={film} level={level} />}
            <section className="sources">
              <h2>About this guide</h2>
              <p>
                {result.engine && result.engine !== 'MiniLM'
                  ? 'AI-written from selected evidence.'
                  : 'AI selects relevant source passages and connects them to characters.'}{' '}
                Results can contain mistakes.{' '}
                {result.writerUnavailable ? 'The optional writer was unavailable.' : ''}
              </p>
              <small>
                {series ? (
                  <>
                    Series data and episode summaries adapted from{' '}
                    <a href={film.url} target="_blank" rel="noreferrer">
                      TVmaze
                    </a>{' '}
                    under{' '}
                    <a
                      href="https://creativecommons.org/licenses/by-sa/4.0/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      CC BY-SA
                    </a>
                    .
                    {result.creditsWiki && (
                      <>
                        {' '}
                        Additional cast credits from{' '}
                        <a href={wikiUrl(result.creditsWiki)} target="_blank" rel="noreferrer">
                          Wikipedia contributors
                        </a>
                        .
                      </>
                    )}
                  </>
                ) : (
                  <>
                    {larp && (
                      <>
                        <a href={wikiUrl(film.wiki)} target="_blank" rel="noreferrer">
                          Wikipedia contributors · {film.title}
                        </a>{' '}
                        ·{' '}
                      </>
                    )}
                    {setup?.movie.qid && (
                      <>
                        <a
                          href={'https://www.wikidata.org/wiki/' + setup.movie.qid}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Wikidata metadata
                        </a>{' '}
                        ·{' '}
                      </>
                    )}
                    Text excerpts adapted from Wikipedia under{' '}
                    <a
                      href="https://creativecommons.org/licenses/by-sa/4.0/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      CC BY-SA 4.0
                    </a>
                    . Cast and film connections from Wikidata.
                  </>
                )}
              </small>
            </section>
          </>
        )}
        <div className="actions">
          {!ready ? (
            (series ? !!selectedEpisode : larp || setup) && (
              <button className="primary" onClick={start}>
                <Sparkles />
                {larp ? 'Generate LARP guide' : 'Build my guide'}
                <ArrowRight />
              </button>
            )
          ) : !result ? (
            <button className="secondary" onClick={() => setStage(false)}>
              Back to options
            </button>
          ) : (
            <button className="secondary" onClick={back}>
              Discover more
            </button>
          )}
          <button className="back" onClick={() => switchMode(larp ? 'catch' : 'larp')}>
            {larp ? 'Switch to Catch-up' : 'Switch to LARP Mode'}
          </button>
        </div>
      </div>
    </div>
  )
}
function EpisodeList({ episodes }: { episodes: Episode[] }) {
  return (
    <div className="episodeList">
      {episodes.map((ep) => (
        <details key={ep.number} className="paste">
          <summary>
            Episode {ep.number} · {ep.name}
          </summary>
          <p>{ep.summary || 'TVmaze has no summary for this episode.'}</p>
          <a href={ep.url} target="_blank" rel="noreferrer" className="ref">
            Episode on TVmaze <ExternalLink />
          </a>
        </details>
      ))}
    </div>
  )
}
type StoryProps = { guide: Story; film: LiveMovie; level: number }
function StoryGuide({ guide: g, film, level }: StoryProps) {
  const [all, expand] = useState(false)
  const limit = all ? Infinity : [3, 6, 12][level]
  return (
    <>
      <section>
        <h2>{g.limited ? 'Available overview' : 'The story'}</h2>
        {g.limited && (
          <p>
            {g.episodes
              ? 'Some episode summaries are unavailable. This recap may be incomplete.'
              : 'A full plot couldn’t be verified for this movie.'}
          </p>
        )}
        {g.story.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
        {g.sourceNotes && (
          <details className="paste" style={{ marginBottom: 16 }}>
            <summary>Check the AI summary against source excerpts</summary>
            {g.sourceNotes.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </details>
        )}
        <a href={film.url || wikiUrl(film.wiki)} target="_blank" rel="noreferrer" className="ref">
          {g.episodes ? 'Series on TVmaze' : 'Full article & cast'} <ExternalLink />
        </a>
      </section>
      {g.episodes && (
        <section>
          <h2>Season {g.season} · Episode guide</h2>
          <EpisodeList episodes={g.episodes} />
        </section>
      )}
      <section>
        <h2>
          <Users /> Who’s who
        </h2>
        {!g.people.length ? (
          <p>Character details are missing from the available sources.</p>
        ) : (
          <div className="people">
            {g.people.slice(0, limit).map((p) => (
              <div key={p.actor}>
                <h3>{p.name}</h3>
                <small>{p.actor}</small>
                {p.detail && <p>{p.detail}</p>}
              </div>
            ))}
          </div>
        )}
        {limit < g.people.length && (
          <button className="back" onClick={() => expand(true)}>
            More characters <ChevronDown />
          </button>
        )}
      </section>
    </>
  )
}
function Conversation({ guide: g, film, level }: StoryProps) {
  const [answer, pick] = useState('')
  const [question, ...choices] = g.quiz
  return (
    <>
      {level > 0 && (g.notes.length > 0 || g.posts.some((p) => p.url !== 'provided')) && (
        <section>
          <h2>
            <MessagesSquare />
            Fan conversation
          </h2>
          <div className="fan">
            {g.notes.map((n) => (
              <div className="note" key={n.label}>
                <div className="eyebrow">{n.label}</div>
                <p>{n.s}</p>
                {n.source === 'provided' ? (
                  <small>Your pasted excerpt · Unverified</small>
                ) : (
                  <a
                    className="ref"
                    target="_blank"
                    rel="noreferrer"
                    href={n.source === 'Wikipedia' ? wikiUrl(film.wiki) : n.source}
                  >
                    {n.sub ? 'r/' + n.sub : 'Wikipedia'} <ExternalLink />
                  </a>
                )}
              </div>
            ))}
            {g.posts
              .filter((p) => p.title !== 'Discussion reply' && p.url !== 'provided')
              .map((p) => (
                <a key={p.url} className="ref post" href={p.url} target="_blank" rel="noreferrer">
                  {p.title} <ExternalLink />
                </a>
              ))}
          </div>
        </section>
      )}
      <section>
        <h2>
          <Sparkles />
          Start a conversation
        </h2>
        <blockquote>{g.prompt}</blockquote>
      </section>
      {level === 2 && question && (
        <section>
          <h2>Quick quiz</h2>
          <p>{question}</p>
          <div className="choices">
            {[...choices].sort().map((c) => (
              <button className="chip" key={c} aria-pressed={answer === c} onClick={() => pick(c)}>
                {c}
              </button>
            ))}
          </div>
          <div aria-live="polite">{answer && (answer === choices[0] ? 'Correct!' : 'Try again.')}</div>
        </section>
      )}
    </>
  )
}
function ContextGuide({
  guide: g,
  film,
  setup,
  seen,
  mark,
  events,
  extra,
  expand,
}: {
  guide: Context
  film: LiveMovie
  setup: Setup
  seen: string[]
  mark: (s: string[]) => void
  events: boolean
  extra: boolean
  expand: () => void
}) {
  const [topic, focus] = useState('')
  const series = film.kind === 'series'
  const edges = g.edges.filter((t) => !seen.includes(keyOf(t)))
  const topics = [...new Set(edges.flatMap((t) => t.topics))]
  const more = !extra && setup.titles.some((t) => t.optional && !seen.includes(keyOf(t)))
  return (
    <>
      <section>
        <h2>Before you watch</h2>
        <p>{g.basics.overview.join(' · ')}</p>
        {g.basics.cast.length > 0 && (
          <p>
            <b>Cast</b> &nbsp;{g.basics.cast.join(', ')}
          </p>
        )}
        {!!g.basics.roles.length && (
          <details className="paste">
            <summary>Reveal credited character names</summary>
            <div className="people">
              {g.basics.roles.map((c) => (
                <div key={c.actor + c.name}>
                  <h3>{c.name}</h3>
                  <small>{c.actor}</small>
                </div>
              ))}
            </div>
          </details>
        )}
        <blockquote>{g.basics.focus}</blockquote>
      </section>
      <section>
        <h2>
          <GitBranch />
          Your lore map
        </h2>
        {!setup.titles.length ? (
          <p>
            {series
              ? 'No previous episodes to connect. You’re ready for the premiere.'
              : 'No earlier movie could be verified. This introduction avoids plot details.'}
          </p>
        ) : (
          <>
            <p>
              {setup.titles.filter((t) => seen.includes(keyOf(t))).length} of {setup.titles.length}{' '}
              {series ? 'season recaps' : 'previously released films'} marked as watched.
            </p>
            {edges.length > 1 && topics.length > 0 && (
              <div className="topics">
                {['', ...topics].map((t) => (
                  <button key={t} className="chip" aria-pressed={t === topic} onClick={() => focus(t)}>
                    {t || 'All connections'}
                  </button>
                ))}
              </div>
            )}
            <div className="map">
              {edges
                .filter((t) => !topic || t.topics.includes(topic))
                .map((t) => (
                  <details open key={t.wiki}>
                    <summary>
                      <span className="year">{t.year}</span>
                      <span>
                        {t.title}
                        {t.optional && <em>Extra lore</em>}
                      </span>
                      <ChevronDown />
                    </summary>
                    <div className="connection">
                      <h3>{t.people}</h3>
                      <p>{t.background}</p>
                      {events && <p>{t.event || 'A plot recap could not be verified.'}</p>}
                      {events && t.episodes && <EpisodeList episodes={t.episodes} />}
                      <div className="edgeActions">
                        <button
                          onClick={() => {
                            focus('')
                            mark([...seen, keyOf(t)])
                          }}
                        >
                          <Check />
                          Seen it
                        </button>
                        {events && !series && (
                          <a href={t.link || wikiUrl(t.wiki)} target="_blank" rel="noreferrer">
                            Earlier film source <ExternalLink />
                          </a>
                        )}
                      </div>
                    </div>
                  </details>
                ))}
              <div className="target">
                <ShieldCheck />
                {film.title}
              </div>
            </div>
            {!edges.length && <p>You’ve covered the essentials in this guide.</p>}
            {more && (
              <button className="secondary" onClick={expand}>
                Include extra lore <ArrowRight />
              </button>
            )}
          </>
        )}
      </section>
    </>
  )
}
