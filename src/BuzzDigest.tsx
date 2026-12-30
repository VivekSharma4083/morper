import { useEffect, useState } from 'react'
import {
  ExternalLink,
  Laugh,
  Lightbulb,
  LoaderCircle,
  MessagesSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react'

type Credit = { site: string; url: string; author?: string; profile?: string; license?: string }
type Card = {
  category: 'meme' | 'theory' | 'interpretation' | 'discussion'
  headline: string
  text: string
  summary?: string
  source: Credit
  questionSource?: Credit
}
type Report = { cards: Card[]; unavailable: string[]; canWrite?: boolean; writerUnavailable?: boolean }
const kinds = {
  meme: ['Meme explained', Laugh],
  theory: ['Fan theory', Lightbulb],
  interpretation: ['Interpretation', Lightbulb],
  discussion: ['Community discussion', MessagesSquare],
} as const
function CreditLine({ credit: c, label }: { credit: Credit; label: string }) {
  if (c.site === 'Memegen')
    return (
      <small className="buzzCredit">
        <a href={c.url} target="_blank" rel="noreferrer">
          Memegen template and caption example <ExternalLink />
        </a>
      </small>
    )
  return (
    <small className="buzzCredit">
      <a href={c.url} target="_blank" rel="noreferrer">
        {label} <ExternalLink />
      </a>
      {' by '}
      {c.profile ? (
        <a href={c.profile} target="_blank" rel="noreferrer">
          {c.author}
        </a>
      ) : (
        c.author
      )}
      {' · '}
      <a
        href={'https://creativecommons.org/licenses/by-sa/' + c.license + '/'}
        target="_blank"
        rel="noreferrer"
      >
        CC BY-SA {c.license}
      </a>
    </small>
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
        {card.summary && <small>Adapted by Morper. Check the original for context.</small>}
      </details>
    </article>
  )
}

export function BuzzDigest({ id, season }: { id: string; season?: number }) {
  const [report, show] = useState<Report>()
  const [stage, change] = useState<'loading' | 'writing' | 'ready' | 'failed'>('loading')
  const [attempt, refresh] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    const get = async (summarize: boolean): Promise<Report> => {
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
      let selected: Report | undefined
      try {
        selected = await get(false)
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
    const timer = setTimeout(run, 250)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [id, season, attempt])
  const cards = report?.cards || []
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
                  : 'Selected source passages. No reliable rewrite was available.'}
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
        <BuzzNote key={c.source.url} card={c} />
      ))}
      {!!report?.unavailable.length && (
        <small>Some results were unavailable from {report.unavailable.join(' and ')}.</small>
      )}
    </div>
  )
}
