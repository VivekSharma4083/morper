import { useEffect, useState } from 'react'
import {
  Laugh,
  Lightbulb,
  LoaderCircle,
  MessagesSquare,
  RefreshCw,
  ScanSearch,
  Sparkles,
} from 'lucide-react'

import { Credit as InlineCredit } from './InlineCredit'
import { matches, type Filter } from './buzzTopics'

type Credit = { site: string; url: string; author?: string; profile?: string; license?: string }
export type Card = {
  category: 'meme' | 'theory' | 'interpretation' | 'discussion' | 'detail'
  headline: string
  text: string
  summary?: string
  source: Credit
  questionSource?: Credit
}
export type BuzzReport = {
  cards: Card[]
  more?: Card[]
  unavailable: string[]
  canWrite?: boolean
  writerUnavailable?: boolean
}
const kinds = {
  meme: ['Meme explained', Laugh],
  theory: ['Fan theory', Lightbulb],
  interpretation: ['Interpretation', Lightbulb],
  discussion: ['Community discussion', MessagesSquare],
  detail: ['Hidden detail', ScanSearch],
} as const
export function CreditLine({ credit: c, label }: { credit: Credit; label: string }) {
  return (
    <InlineCredit
      label={c.site === 'Memegen' ? 'Memegen template and example' : label}
      url={c.url}
      author={c.author}
      profile={c.profile}
      license={c.license}
    />
  )
}
function BuzzNote({ card }: { card: Card }) {
  const [label, Icon] = kinds[card.category]
  return (
    <article className={'buzzNote ' + card.category}>
      <div className="buzzKind">
        <Icon />
        {label}
        <span>{card.summary ? 'AI summary' : 'Source excerpt'}</span>
      </div>
      <h3>{card.headline}</h3>
      <p>{card.summary || card.text}</p>
      <details>
        <summary>
          {card.source.site} · {card.summary ? 'Check summary' : 'Source details'}
        </summary>
        {card.summary && <blockquote>{card.text}</blockquote>}
        {card.questionSource && <CreditLine label="Question" credit={card.questionSource} />}
        <CreditLine label={card.questionSource ? 'Answer' : 'Article'} credit={card.source} />
        {card.summary && <small>Adapted by Morper from the passage above.</small>}
      </details>
    </article>
  )
}

export function BuzzDigest({
  id,
  season,
  filter,
  initial,
  pending,
}: {
  id: string
  season?: number
  filter: Filter
  initial?: BuzzReport | null
  pending: boolean
}) {
  const [written, show] = useState<BuzzReport>()
  const report = written ?? initial
  const [stage, change] = useState<'loading' | 'writing' | 'ready' | 'failed'>('loading')
  const [attempt, refresh] = useState(0)
  useEffect(() => {
    // The overview stream normally carries the ranked web evidence. Only
    // call the separate endpoint for the optional writer, retries or older servers.
    if (pending) return
    const abort = new AbortController()
    const get = async (summarize: boolean): Promise<BuzzReport> => {
      const result = await fetch('/api/buzz?id=' + encodeURIComponent(id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
        body: JSON.stringify({ mode: 'larp', season, summarize }),
        signal: abort.signal,
      })
      if (!result.ok) throw Error('Source unavailable')
      return result.json()
    }
    const run = async () => {
      let selected: BuzzReport | undefined
      try {
        if (initial === null && !attempt) throw Error('Sources unavailable')
        selected = (!attempt && initial) || (await get(false))
        if (abort.signal.aborted) return
        show(selected)
        if (selected.canWrite) {
          change('writing')
          const written = await get(true)
          if (abort.signal.aborted) return
          show(written)
        }
        change('ready')
      } catch {
        if (!abort.signal.aborted) {
          if (selected) show({ ...selected, writerUnavailable: true })
          change(selected ? 'ready' : 'failed')
        }
      }
    }
    void run()
    return () => abort.abort()
  }, [id, season, attempt, initial, pending])
  const candidates = [
    ...(report?.cards || []),
    ...(filter.topic === 'popular' ? [] : (report?.more ?? [])),
  ]
  const cards = candidates
    .filter((c) => matches(filter, c.headline + ' ' + c.text, c.category))
    .slice(0, 5)
  if (filter.topic === 'episodes') return null
  if (filter.topic !== 'popular' && report?.cards.length && !cards.length) return null
  const loading = stage === 'loading' || stage === 'writing'
  return (
    <div className="buzzDigest">
      <div className="buzzActivity" role="status">
        {loading ? <LoaderCircle className="busyBuzz" /> : <Sparkles />}
        {stage === 'loading'
          ? 'Finding memes, theories and discussions…'
          : stage === 'failed'
            ? 'Couldn’t reach discussion sources.'
            : stage === 'writing'
              ? 'Summarizing discussions. You can read the selected passages now.'
              : !cards.length
                ? 'No matching passages found in the available sources.'
                : cards.some((c) => c.summary)
                  ? 'Summarized by Morper. Fan interpretations may differ.'
                  : 'Selected passages from the sources below.'}
        {(stage === 'failed' || report?.writerUnavailable) && (
          <button
            onClick={() => {
              change('loading')
              refresh((a) => a + 1)
            }}
          >
            <RefreshCw />
            Retry
          </button>
        )}
      </div>
      {cards.map((c) => (
        <BuzzNote key={c.source.url + c.text} card={c} />
      ))}
      {!!report?.unavailable.length && (
        <small>Some results were unavailable from {report.unavailable.join(' and ')}.</small>
      )}
    </div>
  )
}
