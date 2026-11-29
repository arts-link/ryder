import { test, expect } from '@playwright/test'

const BASE = '/ryder'

// Three Lighthouse accessibility failures seen on a consuming site:
// - every share link carried aria-label="", which replaces the link's text,
//   so an icon-only button (LinkedIn at size "small") had no accessible name;
// - footer group headings were <h4> right after the article's <h2>s,
//   skipping a level;
// - Hugo's pagination links were bare text, under the 24px target size.

test('every share link has a non-empty accessible name', async ({ page }) => {
  await page.goto(`${BASE}/docs/alerts/`)
  const links = page.locator('a.resp-sharing-button__link')
  const count = await links.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const label = await links.nth(i).getAttribute('aria-label')
    if (label !== null) expect(label.trim()).not.toBe('')
  }
  await expect(page.locator('a[aria-label="Share by email"]')).toHaveCount(1)
})

test('footer group headings are <h2>, not a skipped level', async ({ page }) => {
  await page.goto(`${BASE}/`)
  await expect(page.locator('h4.footer-section-title')).toHaveCount(0)
  await expect(page.locator('h2.footer-section-title').first()).toBeVisible()
})

test('pagination links are at least 24px square', async ({ page }) => {
  await page.goto(`${BASE}/docs/`)
  const links = page.locator('.pagination .page-link')
  const count = await links.count()
  test.skip(count === 0, 'the example site has nothing to page through here')
  for (let i = 0; i < count; i++) {
    const box = await links.nth(i).boundingBox()
    if (!box) continue
    expect(box.width).toBeGreaterThanOrEqual(24)
    expect(box.height).toBeGreaterThanOrEqual(24)
  }
})
