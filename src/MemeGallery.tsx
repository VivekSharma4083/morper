import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  ImageOff,
  Laugh,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import './memes.css'

type Meme = {
  key: string
  name: string
  alt: string
  context?: string
  joke?: string
  discovered?: boolean
  image: string
  provider: 'Imgflip' | 'Memegen'
  url: string
  from?: number
}
type Gallery = { memes: Meme[]; canAnalyze: boolean; partial?: boolean }
type Target = { id: string; season?: number }

async function request({ id, season }: Target, signal: AbortSignal, explain?: string) {
  const res = await fetch('/api/memes?id=' + encodeURIComponent(id), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Morper': 'guide' },
    body: JSON.stringify({ mode: 'larp', season, explain }),
    signal,
  })
  if (!res.ok) throw Error('Memes unavailable')
  return res.json()
}

function Credit({ meme }: { meme: Meme }) {
  return (
    <a className="memeCredit" href={meme.url} target="_blank" rel="noopener noreferrer">
      {meme.provider === 'Imgflip' ? 'Image on Imgflip' : 'Template on Memegen'} <ArrowUpRight />
    </a>
  )
}

function Picture({ meme, onLoad }: { meme: Meme; onLoad: (loaded: boolean) => void }) {
  const [error, fail] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(false)
  useEffect(() => {
    if (zoom) dialog.current?.showModal()
  }, [zoom])
  if (error)
    return (
      <div className="missingMeme">
        <ImageOff />
        <b>Image unavailable</b>
        <p>{meme.alt}</p>
        <button onClick={() => fail(false)}>
          <RefreshCw /> Reload image
        </button>
      </div>
    )
  const img = (
    <img
      src={meme.image}
      alt={meme.alt}
      referrerPolicy="no-referrer"
      onLoad={() => onLoad(true)}
      onError={() => {
        onLoad(false)
        fail(true)
      }}
    />
  )
  return (
    <>
      <button
        className="memeImage"
        aria-label={'Enlarge meme · ' + meme.name}
        aria-description={meme.alt}
        onClick={() => setZoom(true)}
      >
        {img}
        <span>
          <Expand />
        </span>
      </button>
      {zoom && (
        <dialog
          ref={dialog}
          className="memeViewer"
          aria-label={meme.name}
          onClose={() => setZoom(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close()
          }}
        >
          <div>
            <Credit meme={meme} />
            <button aria-label="Close image" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          {img}
        </dialog>
      )}
    </>
  )
}

type Analysis = {
  detail: string
  summary: string
  method: 'vision' | 'ocr'
  episode?: string
  source?: 'TVmaze' | 'Wikipedia'
  guided?: boolean
  background?: boolean
}

// The local model has one slot. Keep its request alive when Next opens the
// card already being analyzed, and give a different unfinished card priority.
function useMemeAnalysis({ id, season }: Target, gallery: Gallery | undefined, index: number) {
  const [results, setResults] = useState(() => new Map<string, Analysis | null>())
  const memes = gallery?.memes ?? []
  const current = memes[index]
  let job: Meme | undefined
  if (gallery?.canAnalyze) {
    for (let offset = 0; offset < memes.length; offset++) {
      const candidate = memes[(index + offset) % memes.length]
      if (!results.has(candidate.key)) {
        job = candidate
        break
      }
    }
  }
  useEffect(() => {
    if (!job) return
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      const result = await request({ id, season }, abort.signal, job.key).catch(() => null)
      if (abort.signal.aborted) return
      // Remember failures so they don't stall the queue or trigger a retry loop.
      const analysis =
        ['vision', 'ocr'].includes(result?.method) && result.detail && result.summary ? result : null
      setResults((previous) => new Map(previous).set(job.key, analysis))
    }, 120)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [id, season, job])

  const preview = job !== current ? job?.image : undefined
  useEffect(() => {
    if (!preview) return
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    image.fetchPriority = 'low'
    image.src = preview
  }, [preview])

  function retry() {
    setResults((previous) => {
      const copy = new Map(previous)
      copy.delete(current.key)
      return copy
    })
  }
  return { analysis: current && results.get(current.key), retry, preparing: !!preview }
}

function StoryCredit({ id, source }: { id: string; source: Analysis['source'] }) {
  if (!source || !/^[sw]\d+$/.test(id)) return null
  const url =
    source === 'TVmaze'
      ? 'https://www.tvmaze.com/shows/' + id.slice(1)
      : 'https://en.wikipedia.org/?curid=' + id.slice(1)
  return (
    <small className="memeSource">
      <a href={url} target="_blank" rel="noopener noreferrer">
        {source}
      </a>
      {' · '}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/"
        target="_blank"
        rel="noopener noreferrer"
      >
        CC BY-SA
      </a>
    </small>
  )
}

function MemeCard({
  meme,
  canAnalyze,
  id,
  season,
  analysis,
  retry,
}: Target & { meme: Meme; canAnalyze: boolean; analysis?: Analysis | null; retry: () => void }) {
  const [loaded, setLoaded] = useState<boolean>()

  const pending = canAnalyze && analysis === undefined && loaded !== false
  const notes = meme.context && meme.joke
  return (
    <article className="memeCard" aria-label={meme.name}>
      <Picture meme={meme} onLoad={setLoaded} />
      <div className="memeNotes">
        <h3>{meme.name}</h3>
        {meme.discovered && season && (
          <small className="memeWarning">Fan posts can include later seasons.</small>
        )}
        {analysis ? (
          <>
            <div className="memeTopic">
              {analysis.background ? 'Story context' : 'The reference'}
              {analysis.episode ? ' · ' + analysis.episode : ''}
            </div>
            <p>{analysis.detail}</p>
            <StoryCredit id={id} source={analysis.source} />
            <div className="memeTopic">Why it’s funny</div>
            <p>{analysis.summary}</p>
            {analysis.guided && <small className="memeSource">Matched to a Morper explanation</small>}
          </>
        ) : pending ? (
          <div className="memeProgress">
            <p>Matching the image to the story and characters…</p>
            <small>{meme.context || 'You can keep browsing while Morper checks the reference.'}</small>
          </div>
        ) : notes ? (
          <>
            <div className="memeTopic">From the guide{meme.from ? ' · Season ' + meme.from : ''}</div>
            <p>{meme.context}</p>
            <div className="memeTopic">Why it works</div>
            <p>{meme.joke}</p>
          </>
        ) : (
          <p className="memeMessage">
            {!loaded
              ? 'Waiting for the image.'
              : canAnalyze
                ? 'Morper couldn’t read this image reliably.'
                : 'Image analysis is off or unavailable.'}
          </p>
        )}
        <div className="memeFoot">
          <span role="status">
            {analysis ? (
              <>
                <Sparkles />
                {analysis.method === 'ocr' ? 'Matched from image text' : 'AI image analysis'}
              </>
            ) : pending ? (
              <>
                <LoaderCircle className="busyBuzz" />
                Connecting the joke…
              </>
            ) : notes ? (
              'Guide notes'
            ) : (
              'Fan post'
            )}
          </span>
          <Credit meme={meme} />
        </div>
        {analysis === null && loaded && (
          <button className="retryVision" onClick={retry}>
            <RefreshCw /> Retry image analysis
          </button>
        )}
      </div>
    </article>
  )
}

export function MemeGallery({
  id,
  season,
  title,
  curatedMeme,
}: Target & { title: string; curatedMeme?: string[] }) {
  const [gallery, show] = useState<Gallery>()
  const [index, select] = useState(0)
  const { analysis, retry: retryAnalysis, preparing } = useMemeAnalysis({ id, season }, gallery, index)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const report: Gallery = await request({ id, season }, abort.signal)
        if (!abort.signal.aborted) show(report)
      } catch {
        if (!abort.signal.aborted) show({ memes: [], canAnalyze: false, partial: true })
      }
    }, 50)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [id, season, attempt])
  const meme = gallery?.memes[index]
  const count = gallery?.memes.length ?? 0
  return (
    <section className="memeGallery" id="memes" tabIndex={-1} aria-labelledby="memesTitle">
      <div className="memeHead">
        <h2 id="memesTitle">
          <Laugh />
          Memes explained
        </h2>
        {count > 1 && (
          <div className="memeControls">
            {preparing && (
              <span
                className="memePreparing"
                role="status"
                aria-label="Preparing more memes"
                title="Analyzing more memes in the background"
              >
                <LoaderCircle className="busyBuzz" />
              </span>
            )}
            <span aria-live="polite">
              {index + 1} / {count}
            </span>
            <button aria-label="Previous meme" onClick={() => select((index + count - 1) % count)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next meme" onClick={() => select((index + 1) % count)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      {!gallery ? (
        <div className="buzzActivity" role="status">
          <LoaderCircle className="busyBuzz" /> Finding memes…
        </div>
      ) : meme ? (
        <MemeCard
          key={meme.key}
          id={id}
          season={season}
          meme={meme}
          canAnalyze={gallery.canAnalyze}
          analysis={analysis}
          retry={retryAnalysis}
        />
      ) : (
        <div className="memeEmpty">
          {curatedMeme && (
            <>
              <h3>{curatedMeme[0]}</h3>
              <p>{curatedMeme[1]}</p>
            </>
          )}
          {gallery.partial ? (
            <div className="buzzActivity" role="status">
              Couldn’t reach all meme sources.
              <button
                onClick={() => {
                  show(undefined)
                  retry((a) => a + 1)
                }}
              >
                <RefreshCw />
                Retry
              </button>
            </div>
          ) : (
            <small>
              No matching public meme image found for {title}
              {season ? ' through season ' + season : ''}.
            </small>
          )}
        </div>
      )}
      {meme && curatedMeme && (
        <details className="extraMeme">
          <summary>From the guide · {curatedMeme[0]}</summary>
          <p>{curatedMeme[1]}</p>
        </details>
      )}
    </section>
  )
}
