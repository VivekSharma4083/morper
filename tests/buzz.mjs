import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { buildSummary } from '../engine/fan-summary.mjs'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1220, height: 850 } })
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const region = page.getByRole('region', { name: 'Internet Buzz' })
const pickTopic = async (name) => region.getByRole('button', { name, exact: true }).click()
const shot = async (name) => {
  if (process.env.SHOTS) await page.screenshot({ path: '.local/' + name + '.png' })
}
const errors = []
const popups = []
page.on('popup', (tab) => popups.push(tab.url()))
const requests = []
const digestRequests = []
const threads = []
const commentRequests = []
const gateWriter = Promise.withResolvers()
const source = {
  site: 'Movies & TV Stack Exchange',
  author: 'Guide reader',
  url: 'https://movies.stackexchange.com/a/12',
  license: '4.0',
}
const note = {
  category: 'theory',
  headline: 'What does the clock represent?',
  text: 'One theory is that the broken clock is a symbol of lost time.',
  source,
}
page.setDefaultTimeout(22000)
page.on('pageerror', (e) => errors.push(e.message))
await page.route('**/*', async (r) => {
  const url = new URL(r.request().url())
  if (/(^|\.)(google|reddit)\.com$/.test(url.hostname) || url.pathname === '/api/reddit') {
    requests.push(url.href)
    return r.abort()
  }
  if (url.pathname === '/api/connections') return r.fulfill({ json: { configured: false } })
  if (url.pathname === '/api/article')
    return r.fulfill({
      json: {
        title: 'Verified article',
        lead: 'Overview from a source.',
        plot: 'A longer plot note.',
        cast: 'A cast note.',
      },
    })
  if (url.pathname === '/api/memes') return r.fulfill({ json: { memes: [], canAnalyze: false } })
  if (url.pathname === '/api/threads') {
    const data = r.request().postDataJSON()
    if (data.commentsFor) {
      commentRequests.push(data)
      if (data.season && commentRequests.filter((x) => x.season).length === 1)
        return r.fulfill({ json: { status: 'unavailable' } })
      return r.fulfill({
        json: {
          status: 'ready',
          sampleSize: 14,
          summary: 'One viewer loved the last scene. Another thought the ending felt rushed.',
          topics: [{ label: 'the ending', count: 5 }],
        },
      })
    }
    threads.push(data)
    const link = {
      sub: 'movies',
      label: data.season ? 'Season discussion' : 'Official discussion',
      url: 'https://www.reddit.com/r/movies/comments/abcde/',
      state: 'ready',
      episode: data.episode,
    }
    const other = {
      sub: 'movies',
      label: 'Viewer reactions',
      url: 'https://www.reddit.com/r/movies/comments/other/',
      state: 'ready',
    }
    const recap = {
      more: [
        {
          kind: 'reaction',
          count: 1,
          threads: ['abcde'],
          points: [
            { thread: 'abcde', text: 'One fan liked how Steve made his choice at the very end.' },
          ],
        },
      ],
      sampleSize: 45,
      topics: [{ label: 'the timeline', count: 10 }],
      items: [
        {
          kind: 'debate',
          count: 2,
          threads: ['abcde', 'other'],
          points: [
            { thread: 'abcde', text: 'One viewer liked the deliberate pacing of the flashback.' },
            { thread: 'other', text: 'Another viewer felt the flashback slowed the story down.' },
          ],
        },
        {
          kind: 'theory',
          count: 3,
          threads: ['abcde', 'other'],
          points: [{ thread: 'other', text: 'One theory is that the clock hides a message.' }],
        },
        {
          kind: 'joke',
          count: 1,
          threads: ['abcde'],
          points: [{ thread: 'abcde', text: 'One fan laughed at the nod to the broken clock.' }],
        },
      ],
    }
    if (data.episode)
      return r.fulfill({
        json: {
          links: [link],
          recap: {
            ...recap,
            items: [
              {
                kind: 'reaction',
                count: 1,
                threads: ['abcde'],
                points: [
                  { thread: 'abcde', text: 'Selected episode ' + data.episode + ' fan reaction.' },
                ],
              },
            ],
          },
        },
      })
    const web =
      url.searchParams.get('id') === 'w704'
        ? { cards: [], unavailable: ['Wikipedia'] }
        : { cards: [note], canWrite: true, unavailable: [] }
    return r.fulfill({
      contentType: 'application/x-ndjson',
      body:
        [
          { links: [link, { ...other, state: 'loading' }], searching: false, web },
          {
            links: [link, other],
            searching: false,
            unavailable: false,
            recap,
            summary: web.cards.length ? buildSummary({ title: 'Example' }, recap, web) : undefined,
          },
        ]
          .map((x) => JSON.stringify(x))
          .join('\n') + '\n',
    })
  }
  if (url.pathname === '/api/buzz') {
    const data = r.request().postDataJSON()
    digestRequests.push(data)
    if (url.searchParams.get('id') === 'w704')
      return r.fulfill({ json: { cards: [], unavailable: ['Wikipedia'] } })
    if (data.summarize) await gateWriter.promise
    return r.fulfill({
      json: {
        cards: [
          data.summarize
            ? { ...note, summary: 'One viewer reads the clock as a reminder of lost time.' }
            : note,
        ],
        canWrite: !data.summarize,
        unavailable: [],
      },
    })
  }
  if (url.origin !== new URL(base).origin) return r.abort()
  return r.continue()
})
async function checkGrid() {
  await region.waitFor()
  assert.equal(await region.locator('.buzzGrid button').count(), 6)
  assert.equal(await region.locator('.buzzGrid [aria-pressed=true]').count(), 1)
  assert.equal(await page.locator('.guidePage a[href^=http]').count(), 0)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
try {
  await page.goto(base + '#guide/endgame/larp', { waitUntil: 'domcontentloaded' })
  await page.locator('.depth').first().click()
  await click('Show full briefing')
  await click('Read plot & cast notes')
  await page.locator('.sourceText').getByText('Plot summary').click()
  await page.getByText('A longer plot note.').waitFor()
  await click('Internet Buzz')
  await checkGrid()
  assert.equal(await region.evaluate((el) => el === document.activeElement), true)
  assert.equal(threads[0].combined, true)
  const summary = region.locator('.fanSummary')
  await summary.getByText('45 comments · 2 Reddit threads').waitFor()
  assert.match(await summary.innerText(), /deliberate pacing/)
  assert.match(await summary.innerText(), /slowed the story/)
  assert.match(await summary.innerText(), /symbol of lost time/)
  await click('Explore all sources')
  await region.locator('.buzzDigest').getByText('Source excerpt', { exact: true }).waitFor()
  assert.ok((await region.innerText()).includes(note.text))
  gateWriter.resolve()
  await region.locator('.buzzDigest').getByText('AI summary', { exact: true }).waitFor()
  await region.getByText('Found via PullPush').waitFor()
  await region.getByText('AI recap · 45 comments from 2 threads').waitFor()
  assert.ok(threads[0].overview)
  assert.deepEqual(commentRequests, [])
  for (const name of ['What fans disagree on', 'Fan theories', 'Jokes & callbacks'])
    await region.getByRole('heading', { name, exact: true }).waitFor()
  assert.equal(await region.locator('.roundupSection.theory .roundupSource').count(), 2)
  await region.locator('.roundup').getByText('Similar takes in 3 comments').waitFor()
  await region.locator('.threadLink').first().click()
  await region.getByText('AI summary · 14 comments sampled').waitFor()
  assert.match(await region.locator('.commentDigest p').innerText(), /ending felt rushed/)
  assert.deepEqual(commentRequests, [{ mode: 'larp', commentsFor: 'abcde' }])
  await region.getByText('the ending · 5').waitFor()
  await region.locator('.threadLink').first().click()
  await region.locator('.buzzDigest .buzzNote summary').first().click()
  assert.equal(await region.locator('.buzzDigest .buzzNote blockquote').innerText(), note.text)
  await region.locator('.buzzDigest .buzzNote .creditLine summary').first().click()
  assert.equal(await region.locator('.buzzDigest .buzzNote code').first().innerText(), source.url)
  assert.equal(digestRequests.length, 1)
  await shot('buzz-film')
  await pickTopic('Fan theories')
  await region.getByText('One theory is that the clock hides a message.').waitFor()
  assert.equal(await region.locator('.roundupSection.joke').count(), 0)
  await region.locator('.roundupSource').first().click()
  await region
    .locator('.roundupEvidence .commentDigest p')
    .filter({ hasText: 'ending felt rushed' })
    .waitFor()
  await pickTopic('Hidden details')
  assert.match(await region.locator('.topicContext').innerText(), /elevator/)
  await pickTopic('Ending explained')
  assert.match(await region.locator('.topicContext').innerText(), /Stones/)
  await pickTopic('Memes & inside jokes')
  await region.getByText('One fan laughed at the nod to the broken clock.').waitFor()
  await pickTopic('Character debates')
  await region.getByLabel('Character for discussion').selectOption('Steve Rogers')
  assert.match(await region.locator('.topicContext').innerText(), /soldier/i)
  await region.getByText(/liked how Steve made his choice/).waitFor()
  await pickTopic('Popular discussions')
  assert.equal(await region.locator('.threadLink').count(), 2)
  assert.equal(threads.length, 1)
  assert.equal(digestRequests.length, 1)
  await click('Switch to Catch-up')
  await click('Build my guide')
  assert.equal(await region.count(), 0)
  assert.equal(await page.locator('.buzzJump').count(), 0)
  assert.equal(threads.length, 1)
  assert.equal(commentRequests.length, 2)
  assert.equal(digestRequests.length, 1)
  console.log(
    'Quick LARP, inline sources, topic filters, character selection and Catch-up isolation passed',
  )
  const gate = Promise.withResolvers()
  await page.route('**/api/guide?*', async (route) => {
    const data = route.request().postDataJSON()
    if (data.setup)
      return route.fulfill({
        json: {
          movie: {},
          titles: [],
          incomplete: false,
          seasons: [
            { number: 1, year: 2008, episodes: [1] },
            { number: 2, year: 2009, episodes: [1, 2, 3] },
          ],
        },
      })
    await gate.promise
    if (!data.season)
      return route.fulfill({
        json: {
          story: [],
          people: [],
          limited: true,
          posts: [],
          notes: [],
          prompt: 'Question',
          quiz: [],
        },
      })
    return route.fulfill({
      json: {
        story: ['Season two'],
        season: data.season,
        episodes: [1, 2, 3].map((number) => ({
          number,
          name: 'An unusually long episode name for testing small screens',
          summary: 'Episode overview',
          url: 'https://www.tvmaze.com/',
        })),
        people: [
          { actor: 'One', name: 'Walter White' },
          { actor: 'Two', name: 'Jesse Pinkman' },
        ],
        posts: [],
        notes: [],
        prompt: 'What happens?',
        quiz: [],
      },
    })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base + '#guide/s169/larp', { waitUntil: 'domcontentloaded' })
  await page.locator('.seasonPickers select').selectOption('2')
  await click('Generate LARP guide')
  await checkGrid()
  await summary.waitFor()
  await summary.locator('.fanEvidence>summary').last().click()
  await summary.locator('.fanAttribution .creditLine summary').first().click()
  assert.equal(await summary.locator('code').first().innerText(), source.url)
  await checkGrid()
  await click('Explore all sources')
  await region.locator('.buzzDigest').getByText('AI summary', { exact: true }).waitFor()
  assert.equal(digestRequests.at(-1).season, 2)
  await region.locator('.threadLink').first().waitFor()
  await region.locator('.threadLink').first().click()
  await click('Retry summary')
  await region.getByText('AI summary · 14 comments sampled').waitFor()
  assert.deepEqual(commentRequests.at(-1), { mode: 'larp', season: 2, commentsFor: 'abcde' })
  assert.equal(threads.at(-1).season, 2)
  assert.ok(threads.every((t) => t.mode === 'larp'))
  await pickTopic('Episode discussions')
  await region.getByLabel('Episode for discussion').selectOption('3')
  await region.getByText('Selected episode 3 fan reaction.').waitFor()
  gate.resolve()
  await page.locator('.status').waitFor()
  await click('Internet Buzz')
  await checkGrid()
  assert.equal(await region.getByLabel('Episode for discussion').inputValue(), '3')
  assert.equal(threads.at(-1).episode, 3)
  assert.equal(threads.at(-1).combined, undefined)
  await shot('buzz-series')
  await pickTopic('Finale explained')
  assert.match(await region.locator('.topicContext').innerText(), /Episode 3/)
  await pickTopic('Character debates')
  await region.getByLabel('Character for discussion').selectOption('Jesse Pinkman')
  for (const w of [320, 375, 720, 721, 768, 1024]) {
    await page.setViewportSize({ width: w, height: 800 })
    await checkGrid()
  }
  const title = 'Chai & Coffee #2 – दोस्त'
  await page.route('**/api/movie?id=704', (route) =>
    route.fulfill({
      json: {
        pageid: 704,
        title,
        wiki: title,
        description: 'Film',
        year: '',
        image: '',
      },
    }),
  )
  await page.goto(base + '#guide/w704/larp', { waitUntil: 'domcontentloaded' })
  await click('Generate LARP guide')
  await page.locator('.status').waitFor()
  await checkGrid()
  await region.getByText(/No matching passages/).waitFor()
  assert.equal(await region.locator('.buzzNote').count(), 0)
  assert.ok(digestRequests.every((x) => x.mode === 'larp'))
  await pickTopic('Character debates')
  assert.equal(await region.locator('select').count(), 0)
  await region.getByText(/No verified character/).waitFor()
  assert.deepEqual(requests, [])
  assert.deepEqual(popups, [])
  assert.deepEqual(errors, [])
  console.log(
    'Automatic summaries, attributions, empty sources, season selection, mobile layout and no Reddit requests passed.',
  )
} finally {
  await browser.close()
}
