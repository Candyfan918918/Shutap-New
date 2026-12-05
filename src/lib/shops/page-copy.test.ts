import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SB_ABOUT, SB_POINTS, SB_BENEFITS, SB_BENEFITS_HEAD, SB_DESCRIPTION, SB_FAQ, SB_GET, SB_REAL, SB_REAL_INTRO, SB_REAL_LINE, SB_REAL_NOTE, SB_REAL_SOURCES, SB_REAL_STATS, SB_SCREENS, SB_VERSUS, SB_COUNT_ON, SB_GET_SHORT, SB_HEADS, SB_REAL_SHORT, SB_SOURCES, SB_VIEWS_SHORT, SB_STEPS, SB_TITLE, SB_VIEWS, SB_VIEWS_INTRO } from './page-copy'

const all = [SB_TITLE, SB_DESCRIPTION, SB_VIEWS_INTRO, ...SB_ABOUT, ...SB_GET, ...SB_STEPS.flatMap((s) => [s.title, s.body]), ...SB_VIEWS.flatMap((v) => [v.title, v.says, v.so]), ...SB_FAQ.flatMap((x) => [x.q, x.a]), SB_REAL_LINE, SB_REAL_INTRO, SB_REAL_NOTE, ...SB_REAL.flatMap((v) => [v.title, v.says, v.so]), ...SB_SCREENS.flatMap((v) => [v.title, v.body]), ...SB_VERSUS.flatMap((v) => [v.what, v.ai, v.us]), ...SB_REAL_STATS.flatMap((v) => [v.what, v.from]), ...SB_COUNT_ON.flatMap((v) => [v.title, v.body]), ...Object.values(SB_HEADS), ...SB_GET_SHORT, ...SB_POINTS, SB_BENEFITS_HEAD, ...SB_BENEFITS.flatMap((v) => [v.title, v.line]), SB_REAL_SHORT, SB_VIEWS_SHORT, ...SB_SCREENS.map((v) => v.short)].join('\n')

test('no word the site never uses', () => {
  for (const w of ['generator', 'joke card', 'anonymous', 'safe space', 'community', 'therapy', 'support', 'positive', 'silver lining', 'reframe', 'resilience', 'mindset', 'the stream', 'writes your', 'writes it for you'])
    assert.ok(!all.toLowerCase().includes(w), `"${w}" is in the small-business page copy`)
  // Candy, Dec 4 2026: "your shop" is a search phrase owners use, so it may ride beside "business"
  // ("business or shop", "my shop") and in kinds of shop; it never stands in for "business" alone.
  assert.ok(!/\bshops?\b/i.test(all.replace(/(coffee|barber|car|repair) shops|business(es)? or shops?|my shop/gi, '')), 'owner-facing copy says business, not shop, outside the allowed search phrases')
})

test('nothing is promised, and nothing that is not built is mentioned', () => {
  for (const w of ['guarantee', 'go viral', 'will get more views', 'more customers', 'more sales', 'send to tiktok', 'sends it to tiktok', 'pro plan'])
    assert.ok(!all.toLowerCase().includes(w), `"${w}" is in the small-business page copy`)
  assert.match(all, /No tool can promise views/)
})

test('what the platforms do is said only with their own pages listed', () => {
  assert.ok(SB_SOURCES.some((s) => s.href.includes('newsroom.tiktok.com')))
  assert.ok(SB_SOURCES.some((s) => s.href.includes('about.instagram.com')))
  for (const v of SB_VIEWS) assert.match(v.says, /TikTok|Instagram/)
})

test('search title and description fit', () => {
  assert.ok(SB_TITLE.length <= 70, String(SB_TITLE.length))
  assert.ok(SB_DESCRIPTION.length <= 190, String(SB_DESCRIPTION.length))
})

test('filming it yourself is argued from sources, never from a views claim', () => {
  assert.ok(SB_REAL_SOURCES.some((s) => s.href.includes('newsroom.tiktok.com')))
  assert.ok(SB_REAL_SOURCES.some((s) => /animoto/i.test(s.name)))
  const real = [SB_REAL_LINE, SB_REAL_INTRO, ...SB_REAL.flatMap((v) => [v.says, v.so])].join('\n').toLowerCase()
  for (const w of ['more views', 'more traffic', 'more followers', 'outperform', 'no ai.']) assert.ok(!real.includes(w), `"${w}" is claimed for filmed video`)
  // Shutap drafts with AI, so the page says "No AI actors", never a flat "no AI"
  assert.match(SB_REAL_LINE, /No AI actors/)
})

test('the page carries the phrases owners search with', () => {
  const page = [SB_TITLE, SB_DESCRIPTION, ...Object.values(SB_HEADS), ...SB_FAQ.map((x) => x.q)].join('\n').toLowerCase()
  for (const w of ['funny videos for your', 'more views on your business videos', 'authentic', 'ai video script', 'shop']) assert.ok(page.includes(w), `"${w}" is missing from the title, description, headings and questions`)
})

test('the benefits say what owners search for, and each one has a drawing', () => {
  const b = SB_BENEFITS.map((x) => x.title + ' ' + x.line).join('\n').toLowerCase()
  for (const w of ['real stories', 'own tone', 'guide you while you shoot', 'your team', 'ai guidance', 'funny script']) assert.ok(b.includes(w), `"${w}" is missing from the benefits`)
  assert.equal(new Set(SB_BENEFITS.map((x) => x.icon)).size, SB_BENEFITS.length)
})
