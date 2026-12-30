import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import films from '../src/films.json' with { type: 'json' }
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 880 } })
page.setDefaultTimeout(6500)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const click = async (name) => page.getByRole('button', { name, exact: true }).first().click()
const body = () => page.locator('body').innerText()
const shot = async (file) => {
  if (process.env.SHOTS) await page.screenshot({ path: '.local/' + file + '.png' })
}
try {
  await page.route('**/api/memes?*', (r) => r.fulfill({ json: { memes: [], canAnalyze: false } }))
  await page.route('**/api/buzz?*', (r) => r.fulfill({ json: { cards: [], unavailable: [] } }))
  await page.route('**/api/threads?*', (r) => r.fulfill({ json: { links: [], unavailable: false } }))
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await click('Next movie')
  await click('Save to My List: Avengers: Endgame')
  await click('My List')
  await page.reload()
  await page.locator('article .tile').first().click()
  await shot('movie')
  await page.locator('dialog .secondary').click()
  await page.getByText('Briefing depth').waitFor()
  await page.locator('.chip').filter({ hasText: 'Civil War' }).click()
  await shot('setup')
  await click('Build my guide')
  await shot('guide')
  assert.ok(!(await body()).includes('Civil War'))
  assert.ok((await body()).includes('Thanos kills Loki'))
  assert.ok(!(await body()).includes('Bruce brings back'))
  await click('Steve Rogers')
  assert.ok(!(await body()).includes('Thanos kills Loki'))
  await click('All connections')
  await click('Edit guide')
  await page.getByRole('switch').click()
  await click('Build my guide')
  assert.ok(!(await body()).includes('Thanos kills Loki'))
  await click('Switch to LARP Mode')
  await page.locator('.depth').last().click()
  assert.ok(!(await body()).includes('Bruce brings back'))
  await click('Show full briefing')
  assert.ok((await body()).includes('Bruce brings back'))
  await click('Bruce Banner')
  assert.ok((await body()).includes('Correct!'))
  await click('Discover more')
  await page.locator('.hero').waitFor()
  await page.keyboard.press('Control+k')
  await page.locator('input').fill('Dune 2')
  await page.locator('input').press('Enter')
  await page.locator('dialog .secondary').click()
  await click('Build my guide')
  assert.ok((await body()).includes('Jamis'))
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('mobile')
  for (const f of films) {
    await page.goto(base + '#guide/' + f.id + '/catch', { waitUntil: 'domcontentloaded' })
    await click('Build my guide')
    const content = await body()
    assert.ok(!content.includes(f.plot) && !content.includes(f.ending) && !content.includes(f.prompt))
    assert.equal(await page.locator('.reader a[href*="reddit"]').count(), 0)
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      f.title + ' catch overflow',
    )
    await click('Switch to LARP Mode')
    await click('Show full briefing')
    assert.ok((await body()).includes(f.ending), f.title)
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      f.title + ' larp overflow',
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    'Browser checks passed for all 12 guides, navigation, saved movies, search, spoilers and quiz.',
  )
} finally {
  await browser.close()
}
