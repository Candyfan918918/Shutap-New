import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PLANS, usd } from '../../pricing'
import { RV_ABOUT, RV_KEYWORDS, RV_COST_LEAD, RV_DEFINITION, RV_DEMO_LEAD, RV_DEMO_NOTE, RV_DEMO_STEPS, RV_DESCRIPTION, RV_FAQ, RV_FREE_LINE, RV_GETS, RV_GETS_LEAD, RV_H1, RV_HEADS, RV_HOW_LEAD, RV_PAINS, RV_PAINS_LEAD, RV_POINTS, RV_VERSUS, RV_AUTH, RV_AUTH_NOTE, RV_AUTH_SOURCES, RV_AUTH_STATS, RV_FUNNY, RV_FUNNY_LEAD, RV_FUNNY_RULES, RV_FUNNY_SOURCES, RV_REAL_SHORT, RV_PLANS, RV_REAL, RV_STEPS, RV_TITLE, RV_TRUST, RV_VIDEOS_LINE, rvStructuredData } from './page-copy'
import { SHOOTS } from './shoots'

const all = [
  RV_TITLE, RV_DESCRIPTION, RV_H1.lead, RV_H1.rest, RV_DEFINITION, RV_FREE_LINE, RV_HOW_LEAD, RV_PAINS_LEAD, RV_REAL_SHORT, RV_FUNNY_LEAD, RV_FUNNY_RULES, RV_AUTH_NOTE, ...RV_POINTS, ...RV_VERSUS.flatMap((r) => [r.what, r.ai, r.us]), ...RV_AUTH.map((x) => x.so), ...RV_FUNNY.map((x) => x.so), RV_GETS_LEAD, RV_DEMO_LEAD, RV_DEMO_NOTE, RV_COST_LEAD, RV_REAL.title, RV_REAL.body, RV_ABOUT.title, RV_ABOUT.helps, RV_ABOUT.body,
  ...Object.values(RV_HEADS).flatMap((h) => [h.lead, h.rest]), ...RV_STEPS.flatMap((s) => [s.title, s.body, s.short]), ...RV_PAINS.flatMap((p) => [p.pain, p.fix]), ...RV_GETS.flatMap((g) => [g.title, g.body]),
  ...RV_TRUST.flatMap((t) => [t.title, t.body]), ...RV_DEMO_STEPS, ...RV_PLANS.flatMap((p) => [p.name, p.price, p.per, p.body]), ...RV_FAQ.flatMap((x) => [x.q, x.a]),
].join('\n')

test('no word the site never uses, and Shutap never "writes it for you"', () => {
  for (const w of ['generator', 'joke card', 'anonymous', 'safe space', 'community', 'therapy', 'support', 'positive', 'silver lining', 'reframe', 'resilience', 'mindset', 'the stream', 'caption', 'writes your', 'writes the script', 'writes a', 'writes it for you', 'kit'])
    assert.ok(!new RegExp(`\\b${w}`, 'i').test(all.replace(/kitchen/gi, '')), `"${w}" is in the realtor page copy`)
})

test('nothing is promised and nobody is counted or quoted', () => {
  for (const w of ['guarantee', 'go viral', 'more views', 'more leads', 'more inquiries', 'more buyers', 'sell faster', 'agents use', 'agents trust', 'testimonial', 'loved by', '%'])
    assert.ok(!all.toLowerCase().includes(w), `"${w}" is in the realtor page copy`)
  // the demo's clips are named for what they are
  assert.match(RV_DEMO_NOTE, /AI illustrations, not real agents/)
})

test('the page names every video the product has, the real price and the free videos', () => {
  for (const s of SHOOTS) assert.ok(RV_VIDEOS_LINE.includes(s.name), s.name)
  assert.ok(RV_FAQ.some((x) => x.q === 'Which videos can I make?' && x.a === RV_VIDEOS_LINE))
  assert.ok(all.includes(usd(PLANS.basic.amount)))
  assert.ok(!/\$(1\.99|7\.99|12\.99)/.test(all), 'an old price or the kit price is on the page')
  assert.match(RV_FREE_LINE, /First 3 videos free/)
})

test('the questions open with what it is, and answer the camera and the computer', () => {
  assert.equal(RV_FAQ[0]!.q, 'What is Shutap for Realtors?')
  assert.ok(RV_FAQ.length >= 12)
  for (const q of ['Do I have to be on camera?', 'Can I use it on my computer?']) assert.ok(RV_FAQ.some((x) => x.q === q), q)
  assert.equal(new Set(RV_FAQ.map((x) => x.q)).size, RV_FAQ.length)
  assert.equal(RV_PAINS.length, 8)
  assert.equal(RV_STEPS.length, 3)
})

test('search title and description fit, and the page code carries the questions, the steps and the prices', () => {
  assert.ok(RV_TITLE.length <= 70, String(RV_TITLE.length))
  assert.ok(RV_DESCRIPTION.length <= 190, String(RV_DESCRIPTION.length))
  const data = rvStructuredData('https://shutap.com', '/realtors')
  assert.deepEqual(data.map((d) => d['@type']), ['FAQPage', 'HowTo', 'WebApplication'])
  assert.equal((data[0]!['mainEntity'] as unknown[]).length, RV_FAQ.length)
  assert.equal((data[1]!['step'] as unknown[]).length, 3)
  assert.equal(data[2]!['url'], 'https://shutap.com/realtors')
  assert.deepEqual((data[2]!['offers'] as { price: string }[]).map((o) => o.price), ['0', PLANS.basic.amount.toFixed(2)])
  // valid JSON, as it is placed in the page
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(data)))
})

test('the five searches Candy named are answered in the questions, named in About and carried in the tags, and no views are promised', () => {
  const searches = ['real estate video ideas', 'open house video ideas', 'real estate TikTok ideas', 'real estate videos get no views', 'video ideas for loan officers']
  for (const q of searches) assert.ok(RV_FAQ.some((x) => x.q.toLowerCase().includes(q.toLowerCase())), q)
  for (const k of ['real estate video ideas', 'open house video ideas', 'real estate TikTok ideas', 'real estate videos get no views', 'Loan officer video ideas']) assert.ok(RV_ABOUT.helps.includes(k), k)
  for (const k of ['real estate video ideas', 'open house video ideas', 'real estate TikTok ideas', 'why my real estate videos get no views', 'loan officer video ideas']) assert.ok(RV_KEYWORDS.includes(k), k)
  assert.match(RV_DESCRIPTION, /^Real estate video ideas/)
  assert.match(RV_DESCRIPTION, /open house/)
  const views = RV_FAQ.find((x) => x.q === 'Why do my real estate videos get no views?')!
  assert.match(views.a, /does not promise views/)
  // every open-house video is named in the open-house answer
  const open = RV_FAQ.find((x) => x.q === 'What are good open house video ideas?')!
  for (const s of SHOOTS.filter((x) => x.status === 'open')) assert.ok(open.a.includes(s.name), s.name)
})

test('the page leads with agents\' problems, then authentic and funny, with every outside fact sourced', () => {
  for (const p of RV_PAINS) { assert.match(p.pain, /^“.+”$/, p.pain); assert.ok(p.fix.length > 30, p.fix) }
  assert.ok(RV_POINTS.some((x) => x.startsWith('Stay authentic')) && RV_POINTS.some((x) => x.startsWith('Be funny')))
  assert.equal(RV_VERSUS.length, 6)
  // what a platform, a survey or a law says always has a source beside it, with the day it was read
  assert.equal(RV_AUTH.length, 3)
  assert.equal(RV_AUTH_SOURCES.length, 3)
  assert.ok(RV_AUTH_SOURCES.some((x) => /AB723/.test(x.href)))
  assert.equal(RV_AUTH_STATS.length, 3)
  assert.equal(RV_FUNNY.length, 4)
  assert.equal(RV_FUNNY_SOURCES.length, 2)
  for (const x of [...RV_AUTH_SOURCES, ...RV_FUNNY_SOURCES]) { assert.match(x.href, /^https:\/\//); assert.match(x.date, /read (Nov|Dec) \d+, 2026/) }
  // no views are promised, and the law is not advice
  assert.match(RV_FUNNY_LEAD, /No tool can promise views, and Shutap does not/)
  assert.match(RV_AUTH_NOTE, /not legal advice/)
  // funny never targets a person or who should buy
  assert.match(RV_FUNNY_RULES, /never about a person/)
})
