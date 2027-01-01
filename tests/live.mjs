import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1220, height: 850 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', async (r) => {
  if (r.url().includes('/api/')) console.log(r.status(), r.url())
})
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
const shot = async (name) => {
  if (process.env.SHOTS) await page.screenshot({ path: '.local/' + name + '.png' })
}
async function waitForGuide() {
  await page.locator('.status,.retry').first().waitFor({ timeout: 170000 })
  if (await page.locator('.retry').count()) throw Error(await page.locator('.retry').innerText())
}
page.setDefaultTimeout(16500)
try {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await click('Search movies and series')
  await page.locator('input').fill('The Matrix Reloaded')
  await page.locator('.external button').first().waitFor()
  await shot('matrix-search')
  await page.locator('.external button').first().click()
  await page.locator('dialog .save').click()
  await page.locator('dialog .secondary').click()
  await page.getByRole('switch').waitFor()
  await click('Build my guide')
  await waitForGuide()
  const guide = await page.locator('.connection').first().innerText()
  if (process.env.REQUIRE_WRITER) assert.match(await page.locator('.status').innerText(), /LFM2.5/)
  console.log(guide.slice(0, 250))
  assert.ok(guide.includes('Neo'))
  assert.ok(!guide.includes('Merovingian'))
  assert.ok(!(await page.locator('.reader a[href*="reddit"]').count()))
  await shot('matrix-guide')
  await click('Edit guide')
  await page.getByRole('switch').click()
  await click('Build my guide')
  await waitForGuide()
  assert.equal(await page.locator('.connection p').count(), 1)
  await click('Seen it')
  assert.equal(await page.locator('.connection').count(), 0)
  await click('Switch to LARP Mode')
  await page.setViewportSize({ width: 375, height: 812 })
  assert.equal(await page.locator('.people').count(), 0)
  await page.locator('.paste summary').click()
  await page
    .locator('textarea')
    .fill('My theory is that the opening scene hints at what the friends really want from each other.')
  await click('Generate LARP guide')
  await waitForGuide()
  assert.ok((await page.locator('.castGraph select option').allTextContents()).includes('Neo'))
  if (process.env.REQUIRE_WRITER) assert.match(await page.locator('.status').innerText(), /LFM2.5/)
  console.log((await page.locator('.reader').last().innerText()).slice(0, 650))
  assert.ok((await page.locator('.people h3').count()) >= 3)
  assert.ok((await page.locator('.fan').innerText()).includes('Your pasted excerpt'))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await shot('matrix-larp')
  await page.reload()
  await page.getByText('Full movie spoilers').waitFor()
  await click('My List')
  await page.locator('.tile').first().click()
  // Check the original saved title independently of poster capitalization.
  assert.equal(await page.locator('dialog h2').textContent(), 'The Matrix Reloaded')
  assert.deepEqual(errors, [])
  console.log('Live guide flow passed.')
} finally {
  await browser.close()
}
