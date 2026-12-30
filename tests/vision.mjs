// Optional integration smoke test with the real public tag pages, image hosts,
// title lookups and local vision runtime. Isolate the slower unrelated guide writer.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1240, height: 900 } })
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const gallery = page.getByRole('region', { name: 'Memes explained' })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(30000)
await page.route('**/api/buzz?*', (r) => r.fulfill({ json: { cards: [], unavailable: [] } }))
await page.route('**/api/guide?*', (r) => {
  const data = r.request().postDataJSON()
  if (data.setup) return r.continue()
  return r.fulfill({
    json: {
      story: ['Guide'],
      people: [],
      season: data.season,
      episodes: [],
      notes: [],
      posts: [],
      prompt: 'Question',
      quiz: [],
    },
  })
})
try {
  for (const [id, name] of [
    ['s44933', 'Severance'],
    ['w41418399', 'John Wick'],
  ]) {
    const start = Date.now()
    await page.goto(base + '#guide/' + id + '/larp', { waitUntil: 'domcontentloaded' })
    if (id.startsWith('s')) await page.locator('.seasonPickers select').selectOption('1')
    await click('Generate LARP guide')
    await click('Memes')
    await gallery.getByText(name + ' · Fan meme').waitFor()
    await page.waitForFunction(() => document.querySelector('.memeImage img')?.naturalWidth > 0)
    const src = await gallery.locator('.memeImage img').getAttribute('src')
    const status = gallery.getByText(
      /AI image analysis|Retry image analysis|Local image analysis is off/,
    )
    await status.waitFor({ timeout: 200000 })
    console.log(
      name,
      src,
      Math.round((Date.now() - start) / 1000) + 's',
      await gallery.locator('.memeNotes').innerText(),
    )
    if (process.env.SHOTS) await gallery.screenshot({ path: '.local/vision-' + id + '.png' })
    assert.equal(await status.innerText(), 'AI image analysis')
    assert.equal(await gallery.locator('.memeNotes p').count(), 2)
    const joke = await gallery.locator('.memeNotes p').last().innerText()
    if (src.endsWith('/9kaq5q.jpg')) assert.match(joke, /vegetables.*achievement/i)
    if (src.endsWith('/ay235e.jpg')) assert.match(joke, /Johnny Utah.*Keanu Reeves/i)
    assert.ok(await gallery.getByRole('link', { name: /Imgflip/ }).isVisible())
    await page.setViewportSize({ width: 390, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.SHOTS) await gallery.screenshot({ path: '.local/vision-' + id + '-mobile.png' })
    await page.setViewportSize({ width: 1240, height: 900 })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
