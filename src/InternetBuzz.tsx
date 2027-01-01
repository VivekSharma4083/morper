import { useState } from 'react'
import {
  Clapperboard,
  Flame,
  Laugh,
  Lightbulb,
  MessagesSquare,
  ScanSearch,
  Tv,
  Users,
  Check,
} from 'lucide-react'
import './buzz.css'
import { MemeGallery } from './MemeGallery'
import { RedditThreads } from './RedditThreads'
import { Credit } from './InlineCredit'
import { matches, details, type Topic, type Filter } from './buzzTopics'

type Props = {
  film: {
    id: string
    title: string
    year: string
    meme?: string[]
    ending?: string
    reaction?: string
    theory?: string
    thread?: string
  }
  season?: number
  people?: { name: string; detail: string }[]
  episodes?: { number: number; name: string; summary?: string }[]
  story?: {
    story: string[]
    sourceNotes?: string[]
    limited: boolean
    notes: { s: string; label: string; sub?: string; source: string }[]
  }
}
function jump(id: string) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  const anchor = id === 'internet-buzz' ? document.getElementById('buzzTitle') : section
  anchor?.scrollIntoView({ block: 'start' })
}
export function BuzzShortcut() {
  return (
    <>
      <button className="buzzJump memeJump" onClick={() => jump('memes')}>
        <Laugh /> Memes
      </button>
      <button className="buzzJump" onClick={() => jump('internet-buzz')}>
        <Flame /> Internet Buzz
      </button>
    </>
  )
}

// Keep guide context separate from fan claims. It stays readable even if
// the archive is busy or a particular topic has no matching comments.
function GuideContext({ film, season, story, people, episodes, filter }: Props & { filter: Filter }) {
  const { topic, name, number } = filter
  const person = people?.find((p) => p.name === name)
  const chosen = topic === 'ending' ? episodes?.at(-1) : episodes?.find((e) => e.number === number)
  const lines = story?.sourceNotes?.length ? story.sourceNotes : (story?.story ?? [])
  const matching = lines.find((line) => matches(filter, line))
  const ending = season ? chosen?.summary : (film.ending ?? (!story?.limited ? lines.at(-1) : undefined))
  const episodeName = chosen ? 'Episode ' + chosen.number + (chosen.name ? ' · ' + chosen.name : '') : ''
  const notes: { label: string; text: string }[] = []
  function add(label: string, text?: string) {
    if (text?.trim() && !notes.some((n) => n.text === text)) notes.push({ label, text })
  }
  switch (topic) {
    case 'popular':
      add('From the guide · Reddit discussion', film.reaction)
      break
    case 'memes':
      if (!film.meme) add('Meme reference', story?.notes.find((n) => n.label === 'Meme reference')?.s)
      break
    case 'theories':
      add('One interpretation', film.theory ?? story?.notes.find((n) => n.label === 'Interpretation')?.s)
      break
    case 'ending':
      add(episodeName || 'What happened', ending)
      if (film.theory && matches(filter, film.theory)) add('One reading', film.theory)
      break
    case 'characters':
      add(name || 'Character notes', person?.detail || matching)
      if (film.theory && matches(filter, film.theory)) add('Interpretation', film.theory)
      if (film.reaction && matches(filter, film.reaction))
        add('From the guide · Reddit discussion', film.reaction)
      break
    case 'episodes':
      add(episodeName, chosen?.summary)
      break
    case 'details':
      add('What to notice', details[film.id] ?? matching)
      break
  }
  if (!notes.length) {
    if (!story && !film.ending && topic !== 'popular')
      return (
        <small className="topicHint">
          The story guide is still loading. Discussion results appear as they arrive.
        </small>
      )
    if (topic === 'ending' || topic === 'episodes')
      return (
        <small className="topicHint">
          No verified {topic === 'ending' ? 'ending' : 'episode recap'} was available for this selection.
        </small>
      )
    return null
  }
  const [sub, thread] = film.thread?.split('/') ?? []
  return (
    <article className="topicContext">
      {notes.map((n) => (
        <div key={n.label}>
          <h4>{n.label}</h4>
          <p>{n.text}</p>
          {n.text === film.reaction && sub && thread && (
            <Credit
              label={'Guide source · r/' + sub}
              url={'https://www.reddit.com/r/' + sub + '/comments/' + thread + '/'}
            />
          )}
        </div>
      ))}
    </article>
  )
}

export function InternetBuzz(props: Props) {
  const { film, season, people = [], episodes = [] } = props
  const [topic, selectTopic] = useState<Topic>('popular')
  const [chosenName, chooseName] = useState('')
  const [chosenNumber, chooseNumber] = useState(0)
  const names = [...new Set(people.map((p) => p.name.trim()).filter(Boolean))]
  const name = names.includes(chosenName) ? chosenName : names[0]
  const number = episodes.find((e) => e.number === chosenNumber)?.number ?? episodes[0]?.number
  const filter: Filter = { topic, name, number }
  const topics: [Topic, string, typeof Flame][] = [
    ['popular', 'Popular discussions', MessagesSquare],
    ['theories', 'Fan theories', Lightbulb],
    ['memes', 'Memes & inside jokes', Laugh],
    ['ending', season ? 'Finale explained' : 'Ending explained', Clapperboard],
    ['characters', 'Character debates', Users],
    season ? ['episodes', 'Episode discussions', Tv] : ['details', 'Hidden details', ScanSearch],
  ]
  return (
    <section
      id="internet-buzz"
      className={'buzz buzzStack' + (topic === 'memes' ? ' showMemes' : '')}
      tabIndex={-1}
      aria-labelledby="buzzTitle"
    >
      <div className="buzzHeading">
        <h2 id="buzzTitle">
          <Flame /> Internet Buzz
        </h2>
      </div>
      <div className="buzzIntro">
        <b>
          {film.title}
          {season ? ' · Season ' + season : film.year ? ' (' + film.year + ')' : ''}
        </b>
        {season ? ' · Discussions may include later spoilers.' : ''}
      </div>
      <div className="buzzGrid" role="group" aria-label="Discussion topics">
        {topics.map(([key, label, Icon]) => (
          <button
            className="buzzTopic"
            key={key}
            aria-controls="buzzResults"
            aria-pressed={topic === key}
            onClick={() => selectTopic(key)}
          >
            <Icon />
            {label}
            {topic === key && <Check className="pickCheck" />}
          </button>
        ))}
      </div>
      <MemeGallery
        key={film.id + '-' + season}
        id={film.id}
        title={film.title}
        season={season}
        curatedMeme={film.meme}
      />
      <div id="buzzResults">
        {topic === 'characters' &&
          (names.length ? (
            <label className="topicPick">
              Character
              <select
                aria-label="Character for discussion"
                value={name}
                onChange={(e) => chooseName(e.target.value)}
              >
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ) : (
            <small className="topicHint">
              {props.story ? 'No verified character names were found.' : 'Checking the cast…'}
            </small>
          ))}
        {topic === 'episodes' && !!episodes.length && (
          <label className="topicPick">
            Episode
            <select
              aria-label="Episode for discussion"
              value={number}
              onChange={(e) => chooseNumber(Number(e.target.value))}
            >
              {episodes.map((e) => (
                <option key={e.number} value={e.number}>
                  {'E' + e.number + (e.name ? ' · ' + e.name : '')}
                </option>
              ))}
            </select>
          </label>
        )}
        <RedditThreads
          key={film.id + '-' + season}
          id={film.id}
          season={season}
          episodes={episodes}
          filter={filter}
        >
          <div aria-live="polite">
            <GuideContext {...props} filter={filter} />
          </div>
        </RedditThreads>
      </div>
    </section>
  )
}
