import { useEffect, useState } from 'react'
import { ArrowUpRight, LoaderCircle, MessagesSquare, RefreshCw, Sparkles } from 'lucide-react'

type Link = { sub: string; label: string; url: string; episode?: number; curated?: boolean }
type Report = { links: Link[]; unavailable: boolean }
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
  const [digests, setDigests] = useState<Record<string, Digest>>({})
  // Start with the first matched thread. Show each result as it arrives, and
  // don't hold up external links or the rest of the guide while summarizing.
  const next = report?.links.find((l) => !digests[l.url])
  useEffect(() => {
    if (!next) return
    const controller = new AbortController()
    async function load(url: string) {
      let result: Digest = { status: 'unavailable' }
      try {
        const commentsFor = url.split('/comments/')[1].split('/')[0]
        const response = await fetch('/api/threads?id=' + encodeURIComponent(id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
          body: JSON.stringify({ mode: 'larp', season, commentsFor }),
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
      if (!controller.signal.aborted) setDigests((old) => ({ ...old, [url]: result }))
    }
    void load(next.url)
    return () => controller.abort()
  }, [next, id, season])
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/threads?id=' + encodeURIComponent(id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
          body: JSON.stringify({ mode: 'larp', season }),
          signal: controller.signal,
        })
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!Array.isArray(data?.links)) throw Error()
        if (!controller.signal.aborted) setReport(data)
      } catch {
        if (!controller.signal.aborted) setReport({ links: [], unavailable: true })
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [id, season, attempt])
  const found = report?.links.some((link) => !link.curated)
  return (
    <div className="redditThreads">
      <div className="buzzHeading">
        <h3>
          <MessagesSquare />
          Reddit discussions
        </h3>
        {found && <small>Found via PullPush</small>}
      </div>
      {!report && (
        <div className="buzzActivity" role="status">
          <LoaderCircle className="busyBuzz" />
          Finding discussion threads…
        </div>
      )}
      {report?.links.map((link) => {
        const name = link.episode && episodes.find((e) => e.number === link.episode)?.name
        return (
          <article key={link.url} className="discussionCard">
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
            <CommentDigest
              active={next === link}
              digest={digests[link.url]}
              retry={() =>
                setDigests((old) => {
                  const copy = { ...old }
                  delete copy[link.url]
                  return copy
                })
              }
            />
          </article>
        )
      })}
      {report && (
        <div className="buzzActivity">
          {report.unavailable ? (
            <>
              <span>Discussion index unavailable. Try the searches below.</span>
              <button
                onClick={() => {
                  setReport(undefined)
                  retry((n) => n + 1)
                }}
              >
                <RefreshCw />
                Retry
              </button>
            </>
          ) : report.links.length ? (
            'Based on a sample of archived comments from PullPush. Reactions may differ from the discussion on Reddit.'
          ) : (
            'No matching threads found in the archive. Try the searches below.'
          )}
        </div>
      )}
    </div>
  )
}
