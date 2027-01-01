import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import films from '../src/films.json' with { type: 'json' }

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1320, height: 900 } })
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.setDefaultTimeout(12000)
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const graph = page.locator('.castGraph')
const panel = page.locator('.tiePanel')
const focus = graph.getByLabel('Focus on a character')
const open = async (id, mode) => {
  await page.goto(base + '#guide/' + id + '/' + mode, { waitUntil: 'domcontentloaded' })
  await click(mode === 'larp' ? 'Show full briefing' : 'Build my guide')
  await graph.waitFor()
}
try {
  await page.route('**/api/**', (route) =>
    route.fulfill({ json: { memes: [], canAnalyze: false, cards: [], links: [], unavailable: [] } }),
  )
  await open('endgame', 'larp')
  assert.equal(await focus.inputValue(), 'Tony Stark')
  await click('Next connection')
  assert.match(await panel.innerText(), /Thanos/)
  await click('Previous connection')
  assert.match(await panel.innerText(), /Steve Rogers/)
  await click('Explore Steve Rogers')
  assert.equal(await focus.inputValue(), 'Steve Rogers')
  assert.match(await panel.innerText(), /Tony Stark/)
  await page
    .locator('.network g:not(.lit) .threadHit')
    .first()
    .evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  assert.doesNotMatch(await panel.innerText(), /Trust rebuilt/i)
  await focus.selectOption('Clint Barton')
  assert.match(await panel.innerText(), /Natasha Romanoff/)
  await click('Reset character map')
  assert.equal(await focus.inputValue(), 'Tony Stark')
  const steve = graph.getByRole('button', { name: 'Explore Steve Rogers' })
  await steve.focus()
  await page.keyboard.press('Enter')
  assert.equal(await focus.inputValue(), 'Steve Rogers')
  await click('Change guide to Catch-up Mode')
  await page.getByRole('button', { name: 'Build my guide' }).waitFor()
  assert.equal(await graph.count(), 0)
  await page.getByRole('switch').click()
  await click('Build my guide')
  assert.doesNotMatch(await graph.innerText(), /Thanos|Vormir/)
  await page
    .locator('.map details')
    .filter({ hasText: 'Civil War' })
    .getByRole('button', { name: 'Seen it' })
    .click()
  assert.doesNotMatch(await graph.innerText(), /Civil War/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const f of films) {
    for (const mode of ['larp', 'catch']) {
      if (f.id === 'endgame' && mode === 'catch') continue
      await open(f.id, mode)
      await page.evaluate(() => document.fonts.ready)
      for (const width of [320, 390, 768, 820, 1366]) {
        await page.setViewportSize({ width, height: 860 })
        const issues = await graph.evaluate((g) => {
          const frame = g.querySelector('.graphFrame').getBoundingClientRect()
          const nodes = [...g.querySelectorAll('.character,.nameTag')].map((e) =>
            e.getBoundingClientRect(),
          )
          const issues = []
          if (document.body.scrollWidth > innerWidth) issues.push('page scroll')
          nodes.forEach((n, i) => {
            if (n.left < frame.left || n.right > frame.right) issues.push('clipped ' + i)
            nodes.slice(i + 1).forEach((m, j) => {
              if (Math.floor(i / 2) === Math.floor((i + 1 + j) / 2)) return
              if (n.left < m.right && n.right > m.left && n.top < m.bottom && n.bottom > m.top)
                issues.push('collision ' + i + ' ' + (i + 1 + j))
            })
          })
          if (g.getAnimations({ subtree: true }).length) issues.push('reduced motion')
          return issues
        })
        assert.deepEqual(issues, [], f.id + ' ' + mode + ' at ' + width + ' ' + issues.join(' '))
      }
    }
  }
  await page.setViewportSize({ width: 375, height: 810 })
  // A real series route with deterministic episode data. Disallow later names
  // and verify the graph remains interactive in names-only mode.
  await page.route('**/api/guide?*', (route) => {
    const { setup, mode } = route.request().postDataJSON()
    const episodes = [{ number: 1, name: 'Pilot', summary: 'Rin helps Theo.', url: '#' }]
    const story = {
      story: ['Rin helps Theo.'],
      people: ['Rin', 'Theo'].map((name) => ({ name, actor: name + ' Actor', detail: '' })),
      episodes,
      season: 1,
      notes: [],
      posts: [],
      quiz: [],
      prompt: 'Discuss',
    }
    const context = {
      basics: { cast: [], roles: [{ name: 'Later character', actor: 'Actor' }], overview: [] },
      edges: [
        {
          title: 'Breaking Bad · Season 1 · through E1',
          year: 2008,
          wiki: 's1',
          topics: ['Rin', 'Theo'],
          episodes,
          people: 'Rin, Theo',
          event: 'Rin helps Theo.',
        },
      ],
    }
    return route.fulfill({
      json: setup
        ? { seasons: [{ number: 1, year: 2008, episodes: [1, 2] }], titles: [], movie: {} }
        : mode === 'larp'
          ? story
          : context,
    })
  })
  await page.goto(base + '#guide/s169/catch')
  await page.locator('.seasonPickers select').nth(1).selectOption('2')
  await click('Build my guide')
  assert.match(await panel.innerText(), /Episode 1/)
  assert.doesNotMatch(await graph.innerText(), /Later character/)
  await click('Edit guide')
  await page.getByRole('switch').click()
  await click('Build my guide')
  assert.match(await panel.innerText(), /Shared cast/i)
  assert.doesNotMatch(await graph.innerText(), /helps/)
  await click('Switch to LARP Mode')
  await click('Generate LARP guide')
  await click('Explore Theo')
  assert.equal(await focus.inputValue(), 'Theo')
  assert.match(await panel.innerText(), /Rin helps Theo/)
  assert.deepEqual(errors, [])
  console.log(
    'Character map links, focus, keyboard, series, spoiler limits and responsive layouts passed.',
  )
} finally {
  await browser.close()
}
