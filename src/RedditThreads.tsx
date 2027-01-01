import { useEffect, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  Lightbulb,
  Laugh,
  CircleHelp,
  LoaderCircle,
  MessagesSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react'

import { matches, type Filter } from './buzzTopics'
import { Credit } from './InlineCredit'
import { BuzzDigest, CreditLine, type BuzzReport } from './BuzzDigest'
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
      items?: Item[]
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
      {sections.map(({ kind, title }) => {
        const entries = digest.items?.filter((item) => item.kind === kind)
        if (!entries?.length) return null
        return (
          <div className="threadPoint" key={kind}>
            <b>{title}</b>
            {entries.map((item) => (
              <div key={item.points[0].text}>
                {item.points.map((point, i) => (
                  <p key={point.text}>
                    {i > 0 && (kind === 'debate' ? 'Counterpoint · ' : 'Reply · ')}
                    {point.text}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )
      })}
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
  threadCount?: number
  overview?: string
  sampleSize: number
  items: Item[]
  more?: Item[]
  topics: { label: string; count: number }[]
}
type Summary = {
  lead?: string
  overview?: string
  sites: string[]
  sections: {
    kind: string
    label: string
    topic?: string
    threads: string[]
    text?: string
    source?: number
    excerpt?: string
    repeats?: number
  }[]
}
type Report = {
  links: Link[]
  unavailable: boolean
  searching: boolean
  recap?: Recap
  summary?: Summary
}
const sections = [
  { kind: 'debate', title: 'What fans disagree on', icon: MessagesSquare },
  { kind: 'theory', title: 'Fan theories', icon: Lightbulb },
  { kind: 'joke', title: 'Jokes & callbacks', icon: Laugh },
  { kind: 'question', title: 'What fans are asking', icon: CircleHelp },
  { kind: 'reaction', title: 'Standout reactions', icon: Sparkles },
]
const threadId = (link: Link) => link.url.split('/comments/')[1]?.split('/')[0]
type Title = { id: string; season?: number; episode?: number }
function Evidence({ links, ids, request }: { links: Link[]; ids: string[]; request: Title }) {
  const [chosen, set] = useState('')
  const active = links.find((l) => threadId(l) === chosen && ids.includes(chosen))
  return (
    <>
      {links
        .filter((link) => ids.includes(threadId(link)))
        .map((link) => {
          const key = threadId(link)
          return (
            <button
              type="button"
              key={key}
              className="roundupSource"
              aria-expanded={key === chosen}
              onClick={() => set(chosen === key ? '' : key)}
            >
              {link.episode ? 'Ep. ' + link.episode : 'r/' + link.sub} · {link.label} <ChevronDown />
            </button>
          )
        })}
      {active && <ThreadCard key={active.url} link={active} {...request} inline />}
    </>
  )
}
function FanBrief({
  report,
  web,
  request,
  loading,
}: {
  report: Report & { summary: Summary }
  web?: BuzzReport | null
  request: Title
  loading: boolean
}) {
  const { summary, recap, links } = report
  const cards = [...(web?.cards ?? []), ...(web?.more ?? [])]
  const count = recap?.threadCount ?? links.filter((l) => l.state === 'ready').length
  const sampled = recap && count > 0
  const hasDebate = summary.sections.some((section) => section.kind === 'debate')
  const reading = report.searching || links.some((l) => l.state === 'loading') || web === undefined
  return (
    <article className="fanSummary" aria-label="Fan discussion summary">
      <div className="fanEyebrow">
        <span>
          <Sparkles /> AI recap
        </span>
        {loading && (
          <small role="status">
            <LoaderCircle className="busyBuzz" />
            {reading ? 'Checking more sources…' : 'Finishing the recap…'}
          </small>
        )}
      </div>
      <h3>{hasDebate ? 'What fans are debating' : 'What fans are talking about'}</h3>
      <div className="fanStats">
        {sampled && (
          <span>
            {recap.sampleSize} comments · {count} Reddit {count === 1 ? 'thread' : 'threads'}
          </span>
        )}
        {summary.sites.map((site) => (
          <span key={site}>
            {site.replace('Science Fiction & Fantasy Stack Exchange', 'Sci-Fi & Fantasy Stack Exchange')}
          </span>
        ))}
      </div>
      {summary.lead && <p className="fanLead">{summary.lead}</p>}
      {summary.overview && <p className="fanPattern">{summary.overview}</p>}
      {summary.sections.map((section, i) => {
        const card = section.source === undefined ? undefined : cards[section.source]
        return (
          <section key={section.kind + (section.text || section.excerpt) + i} className="fanTake">
            <h4>
              {section.label}
              {section.topic && <span> · {section.topic}</span>}
            </h4>
            {section.text && <p>{section.text}</p>}
            {card && section.excerpt && (
              <p className="fanReading">
                <b>
                  {card.source.site.replace(' Stack Exchange', '')}
                  {card.questionSource ? ' answer' : ''} ·{' '}
                </b>
                “{section.excerpt}”
              </p>
            )}
            {section.repeats && <small>Similar takes in {section.repeats} comments</small>}
            <details className="fanEvidence">
              <summary>
                See evidence <ChevronDown />
              </summary>
              {!!section.threads.length && (
                <div className="roundupEvidence">
                  <Evidence links={links} ids={section.threads} request={request} />
                </div>
              )}
              {card && (
                <div className="fanAttribution">
                  {section.text !== card.headline && <b>{card.headline}</b>}
                  {section.excerpt !== card.text && <blockquote>{card.text}</blockquote>}
                  {card.questionSource && <CreditLine credit={card.questionSource} label="Question" />}
                  <CreditLine credit={card.source} label={card.questionSource ? 'Answer' : 'Article'} />
                </div>
              )}
            </details>
          </section>
        )
      })}
      <small>
        Based on{' '}
        {sampled
          ? 'a sample of archived comments' + (summary.sites.length ? ' and the sources shown' : '')
          : 'the sources shown'}
        . {sampled ? 'Mention counts don’t measure agreement. ' : ''}Fan theories are speculative.
      </small>
    </article>
  )
}
function Roundup({
  recap,
  links,
  request,
  filtered,
}: {
  recap: Recap
  links: Link[]
  request: Title
  filtered: boolean
}) {
  const ready = links.filter((l) => l.state === 'ready')
  const sources = (ids: string[]) => <Evidence links={links} ids={ids} request={request} />
  return (
    <div className="roundup">
      <div className="roundupSummary">
        <Sparkles /> {filtered ? 'Matching takes' : 'AI recap'} · {recap.sampleSize} comments from{' '}
        {ready.length} {ready.length === 1 ? 'thread' : 'threads'}
      </div>
      {!filtered && recap.overview && (
        <div className="roundupPoint">
          <p>{recap.overview}</p>
        </div>
      )}
      {!filtered && recap.topics.length > 0 && (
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
  episode,
  inline = false,
}: Title & { link: Link; name?: string; inline?: boolean }) {
  const [open, setOpen] = useState(inline)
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
          body: JSON.stringify({ mode: 'larp', season, episode, commentsFor: threadId(link) }),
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
  }, [open, link.url, link.digest, digest, id, season, episode])
  const disabled =
    link.state === 'loading' ||
    link.state === 'insufficient' ||
    link.state === 'unavailable' ||
    (link.count !== undefined && link.count < 3)
  return (
    <article className="discussionCard">
      {!inline && (
        <button
          className="threadLink"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span>
            <b>
              {link.label}
              {name ? ' · ' + name : ''}
            </b>
            <small>
              r/{link.sub}
              {link.count ? ' · ' + link.count + ' sampled' : ''}
              {!disabled && ' · ' + (open ? 'Hide thread summary' : 'More from this thread')}
            </small>
          </span>
          {!disabled && <ChevronDown />}
        </button>
      )}
      {disabled ? (
        <small>
          {link.state === 'loading'
            ? 'Reading comments…'
            : link.state === 'unavailable'
              ? 'Comments unavailable.'
              : 'Too few comments for an individual summary.'}
        </small>
      ) : (
        open && (
          <>
            <CommentDigest active digest={link.digest || digest} retry={() => setDigest(undefined)} />
            <Credit label={'Source · r/' + link.sub} url={link.url} />
          </>
        )
      )}
    </article>
  )
}

type ThreadProps = {
  children?: ReactNode
  id: string
  season?: number
  episodes: { number: number; name: string }[]
  filter: Filter
}
export function RedditThreads(props: ThreadProps) {
  const { season, filter, children } = props
  // Keep the main stream running when switching topics or selecting an episode.
  return (
    <>
      {filter.topic !== 'popular' && children}
      <div hidden={filter.topic === 'episodes'}>
        <ThreadResults {...props} />
      </div>
      {season && filter.topic === 'episodes' && filter.number && (
        <ThreadResults key={filter.number} {...props} episode={filter.number} />
      )}
    </>
  )
}
function ThreadResults({
  id,
  season,
  episodes,
  filter,
  episode,
  children,
}: ThreadProps & { episode?: number }) {
  const [report, setReport] = useState<Report>()
  const [web, setWeb] = useState<BuzzReport | null>()
  const [expanded, expand] = useState(false)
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
          body: JSON.stringify({
            mode: 'larp',
            season,
            episode,
            overview: true,
            combined: episode ? undefined : true,
          }),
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
          if ('web' in data) setWeb(data.web)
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
  }, [id, season, episode, attempt])
  const links = (report?.links || []).filter((l) => !episode || l.episode === episode)
  const filtered = filter.topic !== 'popular' && !episode
  const recap =
    episode && (!links.length || links.length !== report?.links.length) ? undefined : report?.recap
  const base = recap?.items ?? []
  // Filter the combined highlights and the independently ranked per-thread
  // highlights. Never split a debate into a claim without its counterpoint.
  const pool = [
    ...base,
    ...(recap?.more ?? []),
    ...links.flatMap((l) => (l.digest?.status === 'ready' ? (l.digest.items ?? []) : [])),
  ]
  const seen = new Set<string>()
  const items = filtered
    ? pool
        .filter((item) => {
          if (
            !matches(filter, [item.topic, ...item.points.map((p) => p.text)].join(' '), item.kind) ||
            item.points.some((p) => seen.has(p.text))
          )
            return false
          item.points.forEach((p) => seen.add(p.text))
          return true
        })
        .slice(0, 6)
    : base
  const request = { id, season, episode }
  const visible = filtered ? [] : links
  const unavailable = failed || report?.unavailable || links.some((l) => l.state === 'unavailable')
  const popular = !episode && !filtered
  const summary = popular && report?.summary
  return (
    <>
      {summary && (
        <>
          <FanBrief report={{ ...report!, summary }} web={web} request={request} loading={loading} />
          {!loading && (unavailable || web === null || !!web?.unavailable.length) && (
            <div className="buzzActivity" role="status">
              Some sources couldn’t load.
              <button onClick={() => retry((n) => n + 1)}>
                <RefreshCw />
                Retry
              </button>
            </div>
          )}
          <button className="fanExpand" aria-expanded={expanded} onClick={() => expand(!expanded)}>
            {expanded ? 'Hide source breakdown' : 'Explore all sources'} <ChevronDown />
          </button>
        </>
      )}
      <div hidden={!!summary && !expanded}>
        {popular && children}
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
          {recap && (!filtered || !!items.length) && (
            <Roundup
              key={filter.topic}
              recap={{ ...recap, items }}
              links={links}
              request={request}
              filtered={filtered}
            />
          )}
          {(!!visible.length || !!items.length) && (
            <small>
              Archived comments from PullPush. Counts describe this sample. Quotes are short excerpts and
              may predate edits or deletions.
            </small>
          )}
          {visible.map((link) => (
            <ThreadCard
              key={link.url}
              id={id}
              season={season}
              link={link}
              episode={episode}
              name={link.episode ? episodes.find((e) => e.number === link.episode)?.name : undefined}
            />
          ))}
          {!loading && !summary && unavailable && (
            <div className="buzzActivity" role="status">
              <span>Some archived discussions couldn’t load.</span>
              <button onClick={() => retry((n) => n + 1)}>
                <RefreshCw />
                Retry
              </button>
            </div>
          )}
          {!loading && !unavailable && !links.length && (
            <small>
              {episode
                ? 'No archived discussion matched this episode.'
                : 'No matching discussions were found in the archive.'}
            </small>
          )}
          {!loading && !!links.length && filtered && !items.length && (
            <small>No reliable Reddit highlights matched this topic in the sample.</small>
          )}
          {!filtered && !loading && !unavailable && links.length > 0 && !report?.recap && (
            <small>Too few usable comments for a reliable recap.</small>
          )}
        </div>
        {!episode && (
          <BuzzDigest
            id={id}
            season={season}
            filter={filter}
            initial={web}
            pending={web === undefined && loading}
          />
        )}
      </div>
    </>
  )
}
