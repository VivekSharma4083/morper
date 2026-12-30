import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Clapperboard,
  Flame,
  Laugh,
  Lightbulb,
  MessagesSquare,
  ScanSearch,
  Tv,
  Users,
} from 'lucide-react'
import './buzz.css'
import { MemeGallery } from './MemeGallery'
import { BuzzDigest } from './BuzzDigest'
import { RedditThreads } from './RedditThreads'

type Props = {
  film: { id: string; title: string; year: string; meme?: string[] }
  season?: number
  characters?: string[]
  episodes?: { number: number; name: string }[]
}

type Topic = {
  title: string
  icon: typeof Flame
  query: string
  hint: string
  top?: boolean
  picker?: {
    label: string
    options: { label: string; value: string }[]
    value: string
    change: (value: string) => void
  }
}

function quote(text: string) {
  return '"' + text.replaceAll('"', '').trim() + '"'
}

// Build regular navigation links only. No request is made when the guide loads.
function searchUrl(provider: string, topic: Pick<Topic, 'query' | 'top'>) {
  const url = new URL(
    provider === 'Reddit' ? 'https://www.reddit.com/search/' : 'https://www.google.com/search',
  )
  url.searchParams.set('q', provider === 'Reddit' ? topic.query : 'site:reddit.com ' + topic.query)
  if (provider === 'Reddit' && topic.top) {
    url.searchParams.set('sort', 'top')
    url.searchParams.set('t', 'all')
  }
  return url.href
}

export function BuzzShortcut() {
  function jump(id: string) {
    const section = document.getElementById(id)
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start' })
  }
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

export function InternetBuzz({ film, season, characters = [], episodes = [] }: Props) {
  const [provider, setProvider] = useState('Reddit')
  const [chosenName, chooseName] = useState('')
  const [chosenNumber, chooseNumber] = useState('')
  const names = [...new Set(characters.map((n) => n.trim()).filter(Boolean))]
  const character = names.includes(chosenName) ? chosenName : names[0]
  const episode = episodes.find((e) => String(e.number) === chosenNumber) ?? episodes[0]
  const title = quote(film.title)
  const context = season ? 'season ' + season : film.year || 'movie'
  const base = title + ' ' + context
  const topics: Topic[] = [
    {
      title: 'Popular discussions',
      icon: MessagesSquare,
      query: base + ' discussion',
      top: true,
      hint: provider === 'Reddit' ? 'Top threads of all time' : 'Discussion threads',
    },
    {
      title: 'Memes & inside jokes',
      icon: Laugh,
      query: base + ' memes',
      hint: 'Jokes and fan reactions',
    },
    {
      title: 'Fan theories',
      icon: Lightbulb,
      query: base + ' theories',
      hint: 'Predictions and interpretations',
    },
    {
      title: season ? 'Finale explained' : 'Ending explained',
      icon: Clapperboard,
      query: base + (season ? ' finale explained' : ' ending explained'),
      hint: season ? 'Season ' + season + ' finale' : 'What the ending means',
    },
    {
      title: 'Character debates',
      icon: Users,
      query: base + ' ' + (character ? quote(character) : 'characters') + ' discussion',
      hint: character || 'Character motivations',
      picker: {
        label: 'Character for discussion',
        options: names.map((name) => ({ label: name, value: name })),
        value: character || '',
        change: chooseName,
      },
    },
    season
      ? {
          title: 'Episode discussions',
          icon: Tv,
          query: base + (episode ? ' episode ' + episode.number : ' episode') + ' discussion',
          hint: episode ? 'Episode ' + episode.number : 'Season ' + season,
          picker: {
            label: 'Episode for discussion',
            options: episodes.map((e) => ({
              value: String(e.number),
              label: e.name ? 'E' + e.number + ' · ' + e.name : 'Episode ' + e.number,
            })),
            value: episode ? String(episode.number) : '',
            change: chooseNumber,
          },
        }
      : {
          title: 'Hidden details',
          icon: ScanSearch,
          query: base + ' easter eggs',
          hint: 'References and Easter eggs',
        },
  ]
  return (
    <>
      <MemeGallery
        key={film.id + '-' + season}
        id={film.id}
        title={film.title}
        season={season}
        curatedMeme={film.meme}
      />
      <section id="internet-buzz" className="buzz" tabIndex={-1} aria-labelledby="buzzTitle">
        <div className="buzzHeading">
          <h2 id="buzzTitle">
            <Flame />
            Internet Buzz
          </h2>
        </div>
        <div className="buzzIntro">
          <b>
            {film.title}
            {season ? ' · Season ' + season : film.year ? ' (' + film.year + ')' : ''}
          </b>
          {season ? ' · Series discussions may include later spoilers.' : ''}
        </div>
        <BuzzDigest key={film.id + '-' + season} id={film.id} season={season} />
        <RedditThreads
          key={'threads-' + film.id + '-' + season}
          id={film.id}
          season={season}
          episodes={episodes}
        />
        <div className="buzzHeading buzzSearch">
          <h3>Explore more on Reddit</h3>
          <div className="buzzSwitch" role="group" aria-label="Search Reddit threads with">
            {['Reddit', 'Google'].map((name) => (
              <button key={name} aria-pressed={provider === name} onClick={() => setProvider(name)}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="buzzGrid">
          {topics.map(({ icon: Icon, picker, ...topic }) => {
            return (
              <div key={topic.title} className="buzzTopic">
                <span className="buzzIcon">
                  <Icon />
                </span>
                <div className="buzzText">
                  <a
                    href={searchUrl(provider, topic)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={
                      topic.title +
                      (picker?.value ? ' · ' + topic.hint : '') +
                      ' via ' +
                      provider +
                      ' (opens in a new tab)'
                    }
                  >
                    {topic.title}
                    <ArrowUpRight />
                  </a>
                  {picker && picker.options.length > 1 ? (
                    <div className="buzzPick">
                      <select
                        aria-label={picker.label}
                        value={picker.value}
                        onChange={(e) => picker.change(e.target.value)}
                      >
                        {picker.options.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown />
                    </div>
                  ) : (
                    <small>{topic.hint}</small>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <small className="buzzHelp">
          Searches open in a new tab.{' '}
          {season ? 'Results may spoil later seasons.' : 'Results may contain spoilers.'}
        </small>
      </section>
    </>
  )
}
