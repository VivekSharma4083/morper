import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  Clapperboard,
  Drama,
  ExternalLink,
  Eye,
  GitBranch,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { scene, wikiUrl, type Film, type Mode } from './catalog'
import { connections, guide, keyOf } from './graph'
import { References } from './Sources'
import { BuzzShortcut, InternetBuzz } from './InternetBuzz'
import './guide.css'

type Props = {
  film: Film
  mode: Mode
  seen: string[]
  mark: (s: string[]) => void
  back: () => void
  bookmark: ReactNode
  switchMode: (m: Mode) => void
}
const depths = ['Quick', 'Standard', 'Deep dive']
export function Briefing({ film, mode, seen, mark, back, bookmark, switchMode }: Props) {
  const [ready, setReady] = useState(false)
  const [level, setLevel] = useState(1)
  const [spoilers, setSpoilers] = useState(true)
  const [draft, edit] = useState(seen)
  const [topic, focus] = useState('')
  const larp = mode === 'larp'
  const { titles, edges, known, more } = guide(film.id, draft, level === 2)
  const topics = Array.from(new Set(edges.flatMap((edge) => connections(edge, spoilers))))
  const active = topics.includes(topic) && edges.length > 1 ? topic : ''
  const visible = active ? edges.filter((edge) => connections(edge, spoilers).includes(active)) : edges
  const reset = (value: boolean) => {
    focus('')
    setReady(value)
    window.scrollTo(0, 0)
  }
  const toggle = (key: string) =>
    edit(draft.includes(key) ? draft.filter((s) => s !== key) : [...draft, key])
  const cleared = draft.filter((s) => !titles.some((t) => keyOf(t) === s))
  return (
    <div className="guidePage">
      <div
        className="guideBanner"
        style={{
          backgroundImage:
            'linear-gradient(90deg,#0a0a0e 12%, #0a0a0eb0 47%,transparent),linear-gradient(0deg,#0a0a0e,transparent 85%),url(' +
            scene(film) +
            ')',
        }}
      >
        <div className="reader">
          <button className="back" onClick={back}>
            <ArrowLeft />
            Discover
          </button>
          <div className="eyebrow">
            {larp ? (
              <>
                <Drama />
                LARP Mode
              </>
            ) : (
              <>
                <Clapperboard />
                Catch-up Mode
              </>
            )}
          </div>
          <div className="heading">
            <h1>{film.title}</h1>
            {bookmark}
          </div>
          <p>
            {film.year} &nbsp; · &nbsp; {film.genre} &nbsp; · &nbsp; {film.time}
          </p>
        </div>
      </div>
      <div className="reader">
        {!ready ? (
          <div className="setup">
            {larp ? (
              <div className="notice caution">
                <Eye />
                <span>
                  <b>Full movie spoilers</b>
                  <small>This briefing includes the ending, character arcs and fan theories.</small>
                </span>
              </div>
            ) : (
              <div className="notice">
                <ShieldCheck />
                <span>
                  <b>No spoilers for {film.title}</b>
                  <small>
                    {titles.length
                      ? 'Choose how much to reveal about earlier movies.'
                      : 'You can start here. No earlier movies are required.'}
                  </small>
                </span>
              </div>
            )}
            {!larp && titles.length > 0 && (
              <>
                <div className="heading">
                  <h2>What have you seen?</h2>
                  <button onClick={() => edit(cleared)}>I’m new to this</button>
                </div>
                <p>Check off movies to skip their backstory. We’ll remember on this device.</p>
                <div className="choices">
                  {titles.map((t) => (
                    <button
                      key={keyOf(t)}
                      aria-pressed={draft.includes(keyOf(t))}
                      className="chip"
                      onClick={() => toggle(keyOf(t))}
                    >
                      <span>{draft.includes(keyOf(t)) && <Check />}</span>
                      {t.title} <small>{t.year}</small>
                    </button>
                  ))}
                </div>
                <button
                  role="switch"
                  aria-checked={spoilers}
                  className="slider"
                  onClick={() => setSpoilers(!spoilers)}
                >
                  <span />
                  <span>
                    Reveal earlier movies’ events
                    <small>
                      {spoilers
                        ? 'Includes spoilers for previous films only.'
                        : 'Character introductions only. Prior plot outcomes are hidden.'}
                    </small>
                  </span>
                </button>
              </>
            )}
            {(larp || titles.length > 0) && (
              <>
                <h2>Briefing depth</h2>
                <div className="depths">
                  {depths.map((d, i) => (
                    <button
                      className="depth"
                      key={d}
                      aria-pressed={level === i}
                      onClick={() => setLevel(i)}
                    >
                      {d}
                      <small>
                        {
                          (larp
                            ? ['Plot & main cast', 'Plus memes & theories', 'More characters & quiz']
                            : spoilers
                              ? ['Key events', 'Key events & people', 'Include extra lore']
                              : ['Core cast', 'Character backgrounds', 'Include extra lore'])[i]
                        }
                      </small>
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="actions">
              <button
                className="primary"
                onClick={() => {
                  if (!larp) mark(draft)
                  reset(true)
                }}
              >
                {larp ? 'Show full briefing' : 'Build my guide'}
                <ArrowRight />
              </button>
              <button className="back" onClick={() => switchMode(larp ? 'catch' : 'larp')}>
                {larp ? 'Switch to Catch-up' : 'Switch to LARP Mode'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="status">
              {larp ? <Eye /> : <ShieldCheck />}
              <span>
                {larp
                  ? 'Full spoilers'
                  : titles.length && spoilers
                    ? 'Earlier film spoilers only'
                    : 'Spoiler-free'}{' '}
                · {titles.length || larp ? depths[level] : 'Introduction'}
              </span>
              {larp && <BuzzShortcut />}
              <button onClick={() => reset(false)}>Edit guide</button>
            </div>
            {larp ? (
              <Larp film={film} level={level} />
            ) : (
              <>
                <section>
                  <h2>Before you watch</h2>
                  <p>{film.setup}</p>
                </section>
                {!titles.length ? (
                  <section className="notice">
                    <BookmarkCheck />
                    <span>
                      <b>You’re ready to watch</b>
                      <small>
                        No previous films needed. Save this movie to come back for the full discussion
                        afterward.
                      </small>
                    </span>
                  </section>
                ) : (
                  <section>
                    <h2>
                      <GitBranch />
                      Your lore map
                    </h2>
                    <p>
                      {known} of {titles.length} earlier {titles.length === 1 ? 'film' : 'films'} marked
                      as watched.{' '}
                      {edges.length > 1 ? 'Choose a character or topic to trace their connections.' : ''}
                    </p>
                    {edges.length > 1 && (
                      <div className="topics">
                        {['', ...topics].map((t) => (
                          <button
                            key={t}
                            aria-pressed={t === active}
                            className="chip"
                            onClick={() => focus(active === t ? '' : t)}
                          >
                            {t || 'All connections'}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="map">
                      {visible.map((edge) => (
                        <details key={edge.people + active} open>
                          <summary>
                            <span className="year">{edge.year}</span>
                            <span>
                              {edge.title}
                              {edge.optional && <em>Extra lore</em>}
                            </span>
                            <ChevronDown />
                          </summary>
                          <div className="connection">
                            <h3>{edge.people}</h3>
                            {(level > 0 || active) && <p>{edge.background}</p>}
                            {!spoilers && !active && level === 0 && (
                              <p>{edge.background.split('. ')[0].replace(/\.$/, '')}.</p>
                            )}
                            {spoilers && <p>{edge.event}</p>}
                            <div className="edgeActions">
                              <button
                                onClick={() => {
                                  const next = [...draft, keyOf(edge)]
                                  edit(next)
                                  mark(next)
                                }}
                              >
                                <Check />
                                Seen it
                              </button>
                              {spoilers && (
                                <a target="_blank" rel="noreferrer" href={wikiUrl(edge.wiki)}>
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
                    {!edges.length && <p>You’ve covered the essentials. You’re ready to watch.</p>}
                    {level < 2 && more && (
                      <button
                        className="secondary"
                        onClick={() => {
                          focus('')
                          setLevel(2)
                        }}
                      >
                        Include extra lore <ArrowRight />
                      </button>
                    )}
                  </section>
                )}
              </>
            )}
            <div className="actions">
              <button className="secondary" onClick={back}>
                Discover more
              </button>
              <button className="back" onClick={() => switchMode(larp ? 'catch' : 'larp')}>
                {larp ? 'Switch to Catch-up' : 'Switch to LARP Mode'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
function Larp({ film, level }: { film: Film; level: number }) {
  const [more, expand] = useState(false)
  const [answer, pick] = useState('')
  const [question, correct, ...others] = film.quiz
  const options = [...others, correct].sort()
  const people = film.people.slice(0, more || level === 2 ? undefined : level === 1 ? 4 : 2)
  const [sub, id] = film.thread.split('/')
  return (
    <>
      <section>
        <h2>The story</h2>
        <p>{film.plot}</p>
        <p>{film.ending}</p>
        <a className="ref" href={wikiUrl(film.wiki)} target="_blank" rel="noreferrer">
          Plot & cast · Wikipedia <ExternalLink />
        </a>
      </section>
      <section>
        <h2>
          <Users />
          Who’s who
        </h2>
        <div className="people">
          {people.map(([name, desc]) => (
            <div key={name}>
              <h3>{name}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        {people.length < film.people.length && (
          <button className="back" onClick={() => expand(true)}>
            Show {film.people.length - people.length} more <ChevronDown />
          </button>
        )}
      </section>
      <InternetBuzz film={film} characters={film.people.map(([name]) => name)} />
      {level > 0 && (
        <section>
          <h2>
            <MessagesSquare />
            Fan conversation
          </h2>
          <div className="fan">
            <div className="eyebrow">Theory & interpretation</div>
            <p>{film.theory}</p>
            <div className="eyebrow">From the Reddit discussion</div>
            <p>{film.reaction}</p>
            <a
              className="ref"
              href={'https://www.reddit.com/r/' + sub + '/comments/' + id + '/'}
              target="_blank"
              rel="noreferrer"
            >
              Read the discussion on r/{sub} <ExternalLink />
            </a>
          </div>
        </section>
      )}
      <section>
        <h2>
          <Sparkles />
          Start a conversation
        </h2>
        <blockquote>{film.prompt}</blockquote>
      </section>
      {level === 2 && (
        <section>
          <h2>Quick quiz</h2>
          <p>{question}</p>
          <div className="choices">
            {options.map((o) => (
              <button key={o} className="chip" aria-pressed={answer === o} onClick={() => pick(o)}>
                {o}
              </button>
            ))}
          </div>
          <p aria-live="polite">{answer && (answer === correct ? 'Correct!' : 'Try again.')}</p>
        </section>
      )}
      <References film={film} />
    </>
  )
}
