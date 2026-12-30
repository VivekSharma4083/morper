import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1240, height: 861 } })
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const gallery = page.getByRole('region', { name: 'Memes explained' })
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const shot = async (name) => {
  if (process.env.SHOTS) await page.screenshot({ path: '.local/' + name + '.png' })
}
const checkImage = async () => {
  await gallery.locator('.memeImage img').waitFor()
  await page.waitForFunction(() => document.querySelector('.memeImage img')?.naturalWidth > 0)
  const img = await gallery.locator('.memeImage img').getAttribute('src')
  assert.match(img, /^https:\/\/(i\.imgflip\.com|api\.memegen\.link)\//)
  assert.ok(await gallery.locator('.memeCredit').isVisible())
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log('Loaded', img)
}
const errors = []
page.setDefaultTimeout(180000)
page.on('pageerror', (e) => errors.push(e.message))
const calls = []
page.on('request', (r) => {
  if (new URL(r.url()).pathname === '/api/memes') calls.push(r.postDataJSON())
})
await page.route('**/api/buzz?*', (r) => r.fulfill({ json: { cards: [], unavailable: [] } }))
await page.route('**/api/guide?*', (r) => {
  const data = r.request().postDataJSON()
  if (data.setup) return r.continue()
  return r.fulfill({
    json: {
      story: ['Season overview'],
      season: data.season,
      episodes: [],
      people: [],
      notes: [],
      posts: [],
      prompt: 'Question',
      quiz: [],
    },
  })
})
try {
  await page.goto(base + '#guide/endgame/larp', { waitUntil: 'domcontentloaded' })
  assert.equal(await gallery.count(), 0)
  await click('Show full briefing')
  await click('Memes')
  await checkImage()
  await gallery.getByText('An absolute win').waitFor()
  await gallery.getByText(/AI image analysis|Retry image analysis/).waitFor()
  const analysis = gallery.getByText('AI image analysis')
  const hasVision = await analysis.isVisible()
  if (hasVision) {
    const text = await gallery.locator('.memeNotes').innerText()
    assert.match(text, /Hulk.*Scott/)
    assert.match(text, /suspended.*time off/)
  }
  console.log(await gallery.locator('.memeNotes').innerText())
  await shot('meme-film')
  await gallery.locator('.memeImage').click()
  await page.getByRole('dialog', { name: 'An absolute win' }).waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog.memeViewer').waitFor({ state: 'detached' })
  await click('Next meme')
  await gallery.getByRole('heading', { name: 'I love you 3000' }).waitFor()
  await checkImage()
  const firstRequests = () => calls.filter((c) => c.explain === 'img-3k0ayu').length
  const beforeReturn = firstRequests()
  await click('Previous meme')
  await gallery.getByText('An absolute win').waitFor()
  if (hasVision) {
    assert.ok(await analysis.isVisible())
    await page.waitForTimeout(250)
    assert.equal(firstRequests(), beforeReturn)
  }
  await click('Switch to Catch-up')
  const before = calls.length
  await click('Build my guide')
  assert.equal(await gallery.count(), 0)
  await page.waitForTimeout(450)
  assert.equal(calls.length, before)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base + '#guide/s169/larp', { waitUntil: 'domcontentloaded' })
  await page.locator('.seasonPickers select').selectOption('2')
  await click('Generate LARP guide')
  await click('Memes')
  await checkImage()
  await gallery.getByText('We need to cook').waitFor()
  await gallery.getByText(/AI image analysis|Retry image analysis/).waitFor()
  assert.equal(calls.at(-1).season, 2)
  if (hasVision) {
    const text = await gallery.locator('.memeNotes').innerText()
    assert.match(text, /Walter White.*Jesse.*meth/)
    assert.match(text, /soup.*kitchen/i)
  }
  console.log(await gallery.locator('.memeNotes').innerText())
  await shot('meme-tv')
  await click('Next meme')
  await gallery.getByText('We Are Not the Same').waitFor()
  await checkImage()
  await gallery.locator('.memeImage').click()
  await click('Close image')
  for (const width of [320, 375, 540, 660, 720, 768]) {
    await page.setViewportSize({ width, height: 860 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (width === 320) {
      await page.waitForTimeout(500)
      await checkImage()
      await shot('meme-narrow')
    }
  }
  await page.route('https://i.imgflip.com/**', (r) => r.abort())
  await page.goto(base + '#guide/inception/larp', { waitUntil: 'domcontentloaded' })
  await click('Show full briefing')
  await click('Memes')
  await gallery.getByText('Image unavailable').waitFor()
  assert.ok(await gallery.getByText(/conversation about going deeper/).isVisible())
  await page.unroute('https://i.imgflip.com/**')
  await click('Reload image')
  await checkImage()
  assert.ok(calls.every((c) => c.mode === 'larp'))
  assert.deepEqual(errors, [])
  console.log(
    'Gallery links, navigation, mobile, enlargement, Catch-up isolation and image recovery passed.',
  )
} finally {
  await browser.close()
}
