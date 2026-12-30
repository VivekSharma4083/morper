// Gate each response so this test controls navigation during local inference.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
page.setDefaultTimeout(8000)
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const gallery = page.locator('.memeGallery')
const memes = [1, 2, 3, 4, 5].map((n) => ({
  key: 'img-test' + n,
  name: 'Meme ' + n,
  alt: 'Panel ' + n,
  image: base + 'panel-' + n + '.svg',
  url: 'https://imgflip.com/i/test' + n,
  provider: 'Imgflip',
}))
const requests = []
const images = new Set()
const errors = []
let enabled = true
page.on('pageerror', (e) => errors.push(e.message))
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== new URL(base).origin) return route.abort()
  if (url.pathname.startsWith('/panel-')) {
    images.add(url.href)
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"/>',
    })
  }
  if (url.pathname === '/api/buzz') return route.fulfill({ json: { cards: [], unavailable: [] } })
  if (url.pathname === '/api/threads') return route.fulfill({ json: { links: [], unavailable: false } })
  if (url.pathname === '/api/connections') return route.fulfill({ json: { configured: false } })
  if (url.pathname !== '/api/memes') return route.continue()
  const { explain } = route.request().postDataJSON()
  if (!explain) return route.fulfill({ json: { memes, canAnalyze: enabled } })
  const { promise, resolve } = Promise.withResolvers()
  requests.push({ key: explain, complete: resolve })
  const ok = await promise
  await route.fulfill({
    json: ok
      ? { method: 'vision', detail: 'Reference ' + explain, summary: 'Joke ' + explain }
      : { summary: null },
  })
})
const keys = () => requests.map((r) => r.key)
async function job(n, key) {
  for (let i = 0; !requests[n] && i < 160; i++) await page.waitForTimeout(25)
  assert.equal(requests[n]?.key, 'img-test' + key, JSON.stringify(keys()))
  return requests[n]
}
async function open() {
  await page.goto(base + '#guide/endgame/larp', { waitUntil: 'domcontentloaded' })
  await click('Show full briefing')
  await click('Memes')
  await gallery.getByText('Meme 1', { exact: true }).waitFor()
}
try {
  await open()
  const first = await job(0, 1)
  await page.waitForTimeout(220)
  assert.equal(requests.length, 1)
  first.complete(true)
  const second = await job(1, 2)
  assert.ok(images.has(memes[1].image))
  assert.ok(await gallery.getByText('Joke img-test1').isVisible())
  assert.ok(await gallery.locator('.memePreparing').isVisible())
  await click('Next meme')
  await page.waitForTimeout(230)
  assert.equal(requests.length, 2)
  second.complete(true)
  await gallery.getByText('Joke img-test2').waitFor()
  const third = await job(2, 3)
  await click('Previous meme')
  await click('Previous meme')
  const fifth = await job(3, 5)
  third.complete(true)
  fifth.complete(true)
  await gallery.getByText('Joke img-test5').waitFor()
  // Wrap back to the interrupted item. One failed analysis must not block the rest.
  ;(await job(4, 3)).complete(false)
  ;(await job(5, 4)).complete(true)
  await gallery.locator('.memePreparing').waitFor({ state: 'detached' })
  await click('Previous meme')
  assert.ok(await gallery.getByText('Joke img-test4').isVisible())
  await click('Previous meme')
  await click('Retry image analysis')
  ;(await job(6, 3)).complete(true)
  await gallery.getByText('Joke img-test3').waitFor()
  await click('Next meme')
  assert.ok(await gallery.getByText('Joke img-test4').isVisible())
  await page.waitForTimeout(240)
  assert.equal(requests.length, 7)
  await page.reload()
  await open()
  ;(await job(7, 1)).complete(true)
  const pending = await job(8, 2)
  await click('Switch to Catch-up')
  await gallery.waitFor({ state: 'detached' })
  pending.complete(true)
  await page.waitForTimeout(300)
  enabled = false
  await open()
  await page.waitForTimeout(300)
  assert.equal(requests.length, 9)
  assert.deepEqual(errors, [])
  console.log(
    'Sequential prefetch, in-flight reuse, navigation priority, retries, cache, cancellation and disabled vision passed.',
  )
} finally {
  for (const r of requests) r.complete(false)
  await browser.close()
}
