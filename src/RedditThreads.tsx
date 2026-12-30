import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Lightbulb,
  Laugh,
  CircleHelp,
  LoaderCircle,
  MessagesSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react'

type Link = {
  sub: string
  label: string
  url: string
  episode?: number
  curated?: boolean
  count?: number
  digest?: Digest
  state: 'loading' | 'ready' | 'insufficient' | 'unavailable'
}
type Digest =
  | {
      status: 'ready'
      summary?: string
      sampleSize: number
      topics: { label: string; count: number }[]
    }
  | { status: 'unavailable' | 'insufficient' | 'unclear' }

function CommentDigest({
  digest,
  active,
  retry,
}: {
  digest?: Digest
  active: boolean
  retry: () => void
}) {
  if (!digest)
    return (
      <div className="buzzActivity" role="status">
        {active ? (
          <>
            <LoaderCircle className="busyBuzz" />
            Reading archived comments…
          </>
        ) : (
          'Waiting to summarize this thread…'
        )}
      </div>
    )
  if (digest.status === 'unavailable')
    return (
      <div className="buzzActivity" role="status">
        Comments unavailable.
        <button onClick={retry}>
          <RefreshCw />
          Retry summary
        </button>
      </div>
    )
  if (digest.status === 'unclear')
    return <small>We couldn’t verify a takeaway from these comments.</small>
  if (digest.status !== 'ready') return <small>Too few usable comments for a reliable summary.</small>
  return (
    <div className="commentDigest">
      <div className="buzzKind">
        <Sparkles />
        {digest.summary ? 'AI summary' : 'Discussion themes'} · {digest.sampleSize} comments sampled
      </div>
      {digest.summary && <p>{digest.summary}</p>}
      {digest.topics.length > 0 && (
        <div className="commentTopics" aria-label="Comments mentioning each topic">
          {digest.topics.map((t) => (
            <span key={t.label}>
              {t.label} · {t.count}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

type Kind = 'debate' | 'question' | 'theory' | 'joke' | 'reaction'
type Point = { text: string; thread: string }
type Item = { kind: Kind; points: Point[]; topic?: string; threads: string[]; count: number }
type Recap = {
  overview?: string
  sampleSize: number
  items: Item[]
  topics: { label: string; count: number }[]
}
type Report = { links: Link[]; unavailable: boolean; searching: boolean; recap?: Recap }
const sections = [
  { kind: 'debate', title: 'What fans disagree on', icon: MessagesSquare },
  { kind: 'theory', title: 'Fan theories', icon: Lightbulb },
  { kind: 'joke', title: 'Jokes & callbacks', icon: Laugh },
  { kind: 'question', title: 'What fans are asking', icon: CircleHelp },
  { kind: 'reaction', title: 'Standout reactions', icon: Sparkles },
]
const threadId = (link: Link) => link.url.split('/comments/')[1]?.split('/')[0]
function Roundup({ recap, links }: { recap: Recap; links: Link[] }) {
  const ready = links.filter((l) => l.state === 'ready')
  const sources = (ids: string[]) =>
    links
      .filter((l) => ids.includes(threadId(l)))
      .map((l) => (
        <a
          className="roundupSource"
          key={l.url}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          title={l.label}
        >
          {l.episode ? 'Ep. ' + l.episode : 'r/' + l.sub}
          <ArrowUpRight />
        </a>
      ))
  return (
    <div className="roundup">
      <div className="roundupSummary">
        <Sparkles /> AI recap · {recap.sampleSize} comments from {ready.length}{' '}
        {ready.length === 1 ? 'thread' : 'threads'}
      </div>
      {recap.overview && (
        <div className="roundupPoint">
          <p>{recap.overview}</p>
        </div>
      )}
      {recap.topics.length > 0 && (
        <div className="commentTopics" aria-label="Comments mentioning each topic">
          {recap.topics.map((t) => (
            <span key={t.label}>
              {t.label} · {t.count}
            </span>
          ))}
        </div>
      )}
      {sections.map(({ kind, title, icon: Icon }) => {
        const items = recap.items.filter((x) => x.kind === kind)
        if (!items.length) return null
        return (
          <section key={kind} className={'roundupSection ' + kind} aria-label={title}>
            <h4>
              <Icon />
              {title}
            </h4>
            {items.map((item) => (
              <article key={item.points[0].thread + item.points[0].text} className="roundupFinding">
                {item.points.map((point, i) => (
                  <div className="roundupPoint" key={point.thread + point.text}>
                    <p>
                      {item.points.length > 1 && (
                        <b>
                          {kind === 'debate'
                            ? i
                              ? 'Counterpoint'
                              : 'One view'
                            : i
                              ? 'A reply'
                              : 'Question'}{' '}
                          ·{' '}
                        </b>
                      )}
                      {point.text}
                    </p>
                    <div className="roundupEvidence">
                      {item.points.length === 1 &&
                        (item.count > 1 ? (
                          <small>Similar takes in {item.count} comments</small>
                        ) : kind === 'theory' ? (
                          <small>One comment</small>
                        ) : null)}
                      {sources(item.points.length > 1 ? [point.thread] : item.threads)}
                    </div>
                  </div>
                ))}
              </article>
            ))}
          </section>
        )
      })}
      {!recap.items.length && <small>We couldn’t verify specific takes from these comments.</small>}
    </div>
  )
}

function ThreadCard({
  link,
  name,
  id,
  season,
}: {
  link: Link
  name?: string
  id: string
  season?: number
}) {
  const [open, setOpen] = useState(false)
  const [digest, setDigest] = useState<Digest>()
  useEffect(() => {
    if (!open || digest || link.digest) return
    const controller = new AbortController()
    async function load() {
      let result: Digest = { status: 'unavailable' }
      try {
        const response = await fetch('/api/threads?id=' + encodeURIComponent(id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
          body: JSON.stringify({ mode: 'larp', season, commentsFor: threadId(link) }),
          signal: controller.signal,
        })
        if (response.ok) {
          const data = await response.json()
          if (
            data?.status === 'insufficient' ||
            data?.status === 'unclear' ||
            (data?.status === 'ready' && Array.isArray(data.topics) && data.sampleSize >= 3)
          )
            result = data
        }
      } catch {}
      if (!controller.signal.aborted) setDigest(result)
    }
    void load()
    return () => controller.abort()
  }, [open, link.url, digest, id, season])
  return (
    <article className="discussionCard">
      <a className="threadLink" href={link.url} target="_blank" rel="noopener noreferrer">
        <span>
          <b>
            {link.label}
            {name ? ' · ' + name : ''}
          </b>
          <small>r/{link.sub} · Open thread</small>
        </span>
        <ArrowUpRight />
      </a>
      {link.state === 'loading' ? (
        <small>Reading comments…</small>
      ) : link.state === 'insufficient' || (link.count !== undefined && link.count < 3) ? (
        <small>Too few comments for an individual summary.</small>
      ) : link.state === 'unavailable' ? (
        <small>Comments unavailable.</small>
      ) : (
        <button className="threadMore" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <ChevronDown />
          {open ? 'Hide thread summary' : 'More from this thread'}
        </button>
      )}
      {open && (
        <CommentDigest active digest={link.digest || digest} retry={() => setDigest(undefined)} />
      )}
    </article>
  )
}

export function RedditThreads({
  id,
  season,
  episodes,
}: {
  id: string
  season?: number
  episodes: { number: number; name: string }[]
}) {
  const [report, setReport] = useState<Report>()
  const [attempt, retry] = useState(0)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      setFailed(false)
      setLoading(true)
      try {
        const res = await fetch('/api/threads?id=' + encodeURIComponent(id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
          body: JSON.stringify({ mode: 'larp', season, overview: true }),
          signal,
        })
        if (!res.ok || !res.body) throw Error()
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = '',
          last: Report | undefined
        function read(line: string) {
          if (!line.trim() || signal.aborted) return
          const data = JSON.parse(line)
          if (!Array.isArray(data?.links)) throw Error()
          last = data
          setReport(data)
        }
        while (!signal.aborted) {
          const { value, done } = await reader.read()
          if (done) break
          const lines = (buffer + value).split('\n')
          buffer = lines.pop() || ''
          lines.forEach(read)
        }
        read(buffer)
        if (!last || last.searching || last.links.some((l) => l.state === 'loading')) throw Error()
      } catch {
        if (!signal.aborted) setFailed(true)
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [id, season, attempt])
  const links = report?.links || []
  const unavailable = failed || report?.unavailable || links.some((l) => l.state === 'unavailable')
  return (
    <div className="redditThreads">
      <div className="buzzHeading">
        <h3>
          <MessagesSquare />
          Reddit discussions
        </h3>
        {links.length > 0 && <small>Found via PullPush</small>}
      </div>
      {loading && (
        <div className="buzzActivity" role="status">
          <LoaderCircle className="busyBuzz" />
          {!links.length
            ? 'Finding discussion threads…'
            : report?.searching
              ? 'Checking for more discussions…'
              : 'Reading threads · ' +
                links.filter((l) => l.state !== 'loading').length +
                ' of ' +
                links.length +
                ' complete'}
        </div>
      )}
      {report?.recap && <Roundup recap={report.recap} links={links} />}
      {!!links.length && (
        <small>
          Archived comments from PullPush. Counts describe this sample. Quotes are short excerpts and may
          predate edits or deletions.
        </small>
      )}
      {links.map((link) => (
        <ThreadCard
          key={link.url}
          id={id}
          season={season}
          link={link}
          name={link.episode ? episodes.find((e) => e.number === link.episode)?.name : undefined}
        />
      ))}
      {!loading && unavailable && (
        <div className="buzzActivity" role="status">
          <span>Some archived discussions couldn’t load.</span>
          <button onClick={() => retry((n) => n + 1)}>
            <RefreshCw />
            Retry
          </button>
        </div>
      )}
      {!loading && !unavailable && !links.length && (
        <small>No matching threads found in the archive. Try the searches below.</small>
      )}
      {!loading && !unavailable && links.length > 0 && !report?.recap && (
        <small>Too few usable comments for a reliable recap.</small>
      )}
    </div>
  )
}
