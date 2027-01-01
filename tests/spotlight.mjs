import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
const base = process.env.MORPER_URL || 'http://127.0.0.1:5173/'
const page = await browser.newPage({ viewport: { width: 1440, height: 920 } })
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
const button = (name) => page.getByRole('button', { name, exact: true }).first()
const click = (name) => button(name).click()
const hero = page.locator('.hero')
page.setDefaultTimeout(12000)
try {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await hero.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await click('Surprise me')
  const dialog = page.getByRole('dialog')
  const first = await dialog.locator('h2').innerText()
  assert.equal(await dialog.locator('.explain button').count(), 2)
  await page.keyboard.press('Escape')
  await click('Surprise me')
  assert.notEqual(await dialog.locator('h2').innerText(), first)
  await page.keyboard.press('Escape')
  await button('Next movie').focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('heading', { name: 'Avengers: Endgame' }).waitFor()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('heading', { name: 'Dune: Part Two' }).waitFor()
  await page.mouse.move(220, 250)
  await page.waitForFunction(() => document.querySelector('.hero').style.getPropertyValue('--dx'))
  await click('Save to My List: Dune: Part Two')
  assert.ok((await page.locator('.popPiece').count()) > 0)
  await page.waitForFunction(() => !document.querySelector('.popPiece'))
  await click('Profile menu')
  await page.getByRole('switch', { name: 'Motion effects' }).click()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.shell.quiet .hero').waitFor()
  await click('Remove from My List: Dune: Part Two')
  assert.equal(await page.locator('.popPiece').count(), 0)
  await click('Profile menu')
  await page.getByRole('switch', { name: 'Motion effects' }).click()
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(
    await page.locator('.stampType').evaluate((el) => getComputedStyle(el).animationName),
    'none',
  )
  await page.mouse.move(310, 290)
  await page.waitForTimeout(110)
  assert.equal(await hero.evaluate((el) => el.style.getPropertyValue('--dx')), '')
  const issues = []
  for (const width of [
    320, 360, 390, 430, 600, 700, 701, 740, 768, 850, 901, 1024, 1180, 1366, 1600, 1920,
  ]) {
    await page.setViewportSize({ width, height: 920 })
    for (let i = 0; i < 5; i++) {
      await page
        .locator('.dots button')
        .nth(i)
        .evaluate((el) => el.click())
      await page.locator('.dots button.selected').nth(0).waitFor()
      const check = await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector)?.getBoundingClientRect()
        const marker = box('.marker svg'),
          end = box('.spotlightText .meta')
        return {
          scroll: document.documentElement.scrollWidth > innerWidth + 1,
          nav: innerWidth > 700 && box('nav').right > box('.bar .search').left,
          art: (marker?.right || box('.print').right) > innerWidth + 1,
          underline: marker && marker.bottom > end.top + 4,
          kicker: box('.copy .eyebrow').top < box('.hero').top + 5,
          overlap: box('.modes').bottom > box('.controls').top + 1,
          btn: box('.modes .save').right > innerWidth + 1,
          stamp:
            box('.surprise').bottom > box('.filmType').top &&
            box('.surprise').left < (marker?.right || box('.print').right) &&
            box('.surprise').top < box('.filmType').bottom,
        }
      })
      const issuesHere = Object.keys(check).filter((k) => check[k])
      if (issuesHere.length) issues.push([width, i, issuesHere])
    }
  }
  if (issues.length) console.log('issues', JSON.stringify(issues))
  assert.equal(issues.length, 0)
  // Dispatch a touch swipe on the artwork through Chromium's input pipeline.
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await touch.goto(base, { waitUntil: 'domcontentloaded' })
  await touch.locator('.hero').waitFor()
  const client = await touch.context().newCDPSession(touch)
  for (const [type, x] of [
    ['touchStart', 290],
    ['touchMove', 192],
    ['touchMove', 102],
    ['touchEnd', 0],
  ]) {
    await client.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 140 }] : [] })
  }
  await touch.getByRole('heading', { name: 'Avengers: Endgame' }).waitFor()
  await touch.close()
  assert.deepEqual(errors, [])
  console.log(
    'Spotlight controls, random picks, bookmarks, motion settings and 80 responsive layouts passed.',
  )
} finally {
  await browser.close()
}
