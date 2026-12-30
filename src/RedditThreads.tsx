import { useEffect, useState } from 'react'
import { ArrowUpRight, LoaderCircle, MessagesSquare, RefreshCw } from 'lucide-react'

type Link = { sub: string; label: string; url: string; episode?: number; curated?: boolean }
type Report = { links: Link[]; unavailable: boolean }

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
          <a
            className="threadLink"
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>
              <b>
                {link.label}
                {name ? ' · ' + name : ''}
              </b>
              <small>r/{link.sub}</small>
            </span>
            <ArrowUpRight />
          </a>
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
          ) : found ? (
            'Threads open on Reddit. Archived links may be out of date.'
          ) : report.links.length ? (
            'Selected by Morper. Opens on Reddit.'
          ) : (
            'No matching threads found in the archive. Try the searches below.'
          )}
        </div>
      )}
    </div>
  )
}
