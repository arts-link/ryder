import { test, expect } from '@playwright/test'

const BASE = '/ryder'

// Regression coverage for item 2.2. head/schema.html used to hand-write JSON as
// template text, which meant every emitted block failed to parse — silently,
// since Hugo has no idea what is inside a <script> tag. It is now built from
// Hugo dicts and serialised with jsonify, and this suite asserts the property
// that actually matters: the output parses.

/** Return the parsed contents of every application/ld+json block on the page. */
async function jsonLd(page) {
  const raw = await page.locator('script[type="application/ld+json"]').allTextContents()
  return raw.map((text, i) => {
    try {
      return JSON.parse(text)
    } catch (err) {
      throw new Error(`JSON-LD block ${i} failed to parse: ${err.message}\n${text.slice(0, 400)}`)
    }
  })
}

const typesOf = (blocks) =>
  blocks.flatMap((b) => (Array.isArray(b) ? b : [b])).map((b) => b['@type'])

test('every JSON-LD block on the home page parses', async ({ page }) => {
  await page.goto(`${BASE}/`)
  const blocks = await jsonLd(page)
  expect(blocks.length).toBeGreaterThan(0)
  expect(typesOf(blocks)).toContain('WebSite')
})

test('every JSON-LD block on a post parses, with breadcrumbs', async ({ page }) => {
  await page.goto(`${BASE}/docs/recipe-lemon-chia-granola/`)
  const blocks = await jsonLd(page)
  const types = typesOf(blocks)
  expect(types).toContain('BlogPosting')
  expect(types).toContain('BreadcrumbList')
  // Exactly ONE, even though the page has categories. There used to be a second,
  // category-derived trail, so a categorised page shipped two competing
  // BreadcrumbLists for a single URL.
  expect(types.filter((t) => t === 'BreadcrumbList').length).toBe(1)
})

// The visible trail and the JSON-LD are gated on the same rule, so a page whose
// only ancestor is home renders neither. Emitting a BreadcrumbList here would
// describe navigation the page does not have.
test('a top-level page emits no BreadcrumbList', async ({ page }) => {
  await page.goto(`${BASE}/docs/`)
  expect(typesOf(await jsonLd(page))).not.toContain('BreadcrumbList')
})

// The last ListItem is the current page: it carries a name so the trail reads
// completely, and no `item`, because linking the page you are already on is
// what the visible trail stopped doing. Ancestors use .LinkTitle, matching the
// visible crumbs.
test('the BreadcrumbList trail is Home, ancestors, then an unlinked leaf', async ({ page }) => {
  await page.goto(`${BASE}/docs/breadcrumbs/three-levels-deep/`)
  const crumbs = (await jsonLd(page)).find((b) => b['@type'] === 'BreadcrumbList')
  expect(crumbs).toBeTruthy()

  const items = crumbs.itemListElement
  expect(items.map((i) => i.name)).toEqual(['Home', 'Docs', 'Breadcrumbs', 'Three Levels Deep'])
  expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4])

  // Every ancestor is linked...
  for (const item of items.slice(0, -1)) {
    expect(item.item).toBeTruthy()
  }
  // ...and the leaf is not.
  expect(items[items.length - 1].item).toBeUndefined()
})

// The recipe demo page's own front matter used to declare `recipe = true` after
// a [menu] table, so TOML absorbed it into menu.main and the Recipe block was
// never emitted at all. Assert the type is present, not merely that whatever
// is present parses.
test('the recipe page emits a Recipe block with ingredients and steps', async ({ page }) => {
  await page.goto(`${BASE}/docs/recipe-lemon-chia-granola/`)
  const blocks = await jsonLd(page)
  const recipe = blocks.find((b) => b['@type'] === 'Recipe')
  expect(recipe).toBeTruthy()
  expect(recipe.recipeIngredient.length).toBeGreaterThan(0)
  expect(recipe.recipeInstructions.length).toBeGreaterThan(0)
  expect(recipe.recipeInstructions[0]['@type']).toBe('HowToStep')
})

// params.schema.type selects the site-wide entity without overriding any file.
test('the home page carries the site-wide entity from params.schema.type', async ({ page }) => {
  await page.goto(`${BASE}/`)
  const blocks = await jsonLd(page)
  const entity = blocks.find((b) => b['@type'] === 'Organization')
  expect(entity).toBeTruthy()
  expect(entity.url).toBeTruthy()
  expect(entity.name).toBeTruthy()
})

// The whole point of the hook: a site ADDS a type and keeps the theme's blocks.
// exampleSite shadows head/schema-extra.html with a SoftwareSourceCode block.
test('head/schema-extra.html adds a type without displacing the theme blocks', async ({ page }) => {
  await page.goto(`${BASE}/`)
  const blocks = await jsonLd(page)
  const types = typesOf(blocks)
  expect(types).toContain('SoftwareSourceCode')
  // ...and the theme's own blocks are all still there.
  expect(types).toContain('WebSite')
  expect(types).toContain('Organization')

  const extra = blocks.find((b) => b['@type'] === 'SoftwareSourceCode')
  expect(extra.codeRepository).toBe('https://github.com/arts-link/ryder')
})

// The hook is home-gated in exampleSite, so it must not leak onto other pages —
// this proves the assertion above is reading the hook rather than something
// the theme emits unconditionally.
test('the schema-extra hook only fires where its own guard allows', async ({ page }) => {
  await page.goto(`${BASE}/docs/`)
  const types = typesOf(await jsonLd(page))
  expect(types).not.toContain('SoftwareSourceCode')
})

// Regression for the three mismatched homepage tests the rewrite removed
// (eq .Title .Site.Title / .IsHome / ne .Title .Site.Title). A non-home page
// must never receive the homepage WebSite block or the site-wide entity.
test('a non-home page does not receive homepage schema', async ({ page }) => {
  await page.goto(`${BASE}/docs/alerts/`)
  const blocks = await jsonLd(page)
  const top = blocks.map((b) => b['@type'])
  expect(top).toContain('BlogPosting')
  expect(top).not.toContain('Organization')
  expect(top).not.toContain('WebSite')
  // mainEntityOfPage is a nested WebPage; no top-level WebPage block.
  expect(top).not.toContain('WebPage')
})

// The publisher is the site entity, linked by @id, not a separate hard-coded
// Organization.
test('every page names the site entity as publisher', async ({ page }) => {
  await page.goto(`${BASE}/`)
  const entity = (await jsonLd(page)).find((b) => b['@type'] === 'Organization')
  await page.goto(`${BASE}/docs/alerts/`)
  const post = (await jsonLd(page)).find((b) => b['@type'] === 'BlogPosting')
  expect(entity['@id']).toBeTruthy()
  expect(post.publisher['@id']).toBe(entity['@id'])
})

// Sections, taxonomies and terms list other pages. They used to be marked up
// as BlogPosting, which claimed an article with no body for every tag.
test('list pages are CollectionPage, not BlogPosting', async ({ page }) => {
  for (const path of ['/docs/', '/tags/']) {
    await page.goto(`${BASE}${path}`)
    const top = (await jsonLd(page)).map((b) => b['@type'])
    expect(top, path).toContain('CollectionPage')
    expect(top, path).not.toContain('BlogPosting')
  }
})

// One description for every consumer. params.taxonomyDescription used to reach
// the meta tag only, so og:description, twitter:description and JSON-LD on a
// term page fell back to the site-wide sentence.
test('meta, Open Graph, Twitter and JSON-LD share one description', async ({ page }) => {
  for (const path of ['/', '/docs/', '/docs/alerts/', '/tags/']) {
    await page.goto(`${BASE}${path}`)
    const meta = await page.locator('meta[name="description"]').getAttribute('content')
    expect(meta, path).toBeTruthy()
    expect(await page.locator('meta[property="og:description"]').getAttribute('content'), path).toBe(meta)
    expect(await page.locator('meta[name="twitter:description"]').getAttribute('content'), path).toBe(meta)
    const main = (await jsonLd(page)).find((b) => ['WebSite', 'BlogPosting', 'CollectionPage'].includes(b['@type']))
    expect(main.description, path).toBe(meta)
  }
})

// articleBody used to inline the entire rendered page into every BlogPosting.
test('BlogPosting does not inline the whole page body', async ({ page }) => {
  await page.goto(`${BASE}/docs/alerts/`)
  const post = (await jsonLd(page)).find((b) => b['@type'] === 'BlogPosting')
  expect(post.articleBody).toBeUndefined()
  // Dates are RFC 3339, not Go's default time formatting.
  if (post.datePublished) {
    expect(post.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  }
})
