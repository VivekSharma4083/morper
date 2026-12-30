import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(process.env.MORPER_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Profile menu' }).click()
  await page.getByRole('button', { name: 'Connections' }).click()
  await page.getByText('Guide writer', { exact: true }).waitFor({ timeout: 10000 })
  console.log(await page.locator('.connections strong').allTextContents())
  if (await page.locator('.connections .paste').count()) {
    await page.locator('.connections .paste summary').click()
    assert.match(await page.locator('.connections .paste p').innerText(), /Morper/)
    assert.equal(
      await page.locator('.connections .ref').first().getAttribute('href'),
      '/reddit-request.html',
    )
    await page.locator('.connections .paste summary').click()
  }
  assert.equal(await page.locator('input[name="secret"]').getAttribute('type'), 'password')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (process.env.SHOTS) await page.screenshot({ path: '.local/connections.png', fullPage: true })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
