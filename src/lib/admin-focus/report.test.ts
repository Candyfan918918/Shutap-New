import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildFocusReport, productOfEvent, type FocusInput } from './report'

const NOW = Date.parse('2026-12-16T03:00:00Z') // Dec 15, 7 pm Pacific
const H = 3_600_000
const at = (msAgo: number) => new Date(NOW - msAgo).toISOString()

function input(over: Partial<FocusInput> = {}): FocusInput {
  return {
    now: NOW,
    since: NOW - 7 * 24 * H,
    events: [],
    visits: [],
    profiles: [],
    videos: [],
    admins: new Set(['admin-1']),
    adminBrowsers: new Set(['admin-browser']),
    hidden: new Map(),
    places: new Map(),
    ...over,
  }
}

const visit = (session: string, msAgo: number, extra: Partial<FocusInput['visits'][number]> = {}) => ({
  user_id: null, session_id: session, started_at: at(msAgo), path: '/realtors', landing_path: '/realtors',
  referrer: null, utm_source: null, utm_campaign: null, country: 'US', city: null, region: null, ...extra,
})
const ev = (name: string, msAgo: number, session: string | null, user: string | null = null, properties: Record<string, unknown> = {}) => ({
  user_id: user, session_id: session, name, properties, ts: at(msAgo),
})

test('events are filed by name, page views by path', () => {
  assert.equal(productOfEvent('sb_step', { product: 'bits' }), 'smallbusiness')
  assert.equal(productOfEvent('shop_video_made', null), 'smallbusiness')
  assert.equal(productOfEvent('rv_open', null), 'realtors')
  assert.equal(productOfEvent('realtor_listing_read', null), 'realtors')
  assert.equal(productOfEvent('page_view', { path: '/realtors' }), 'realtors')
  assert.equal(productOfEvent('page_view', { path: '/realtors-lab' }), null)
  assert.equal(productOfEvent('page_view', { path: '/bits' }), null)
  assert.equal(productOfEvent('listing_read', null), null) // the old realtor kit
})

test('a sign-up folds its guest browser in and counts as new', () => {
  const r = buildFocusReport(input({
    visits: [visit('g1', 5 * H, { utm_source: 'chatgpt', utm_campaign: 'listing' })],
    events: [
      ev('rv_open', 5 * H, 'g1'),
      ev('realtor_listing_read', 5 * H, 'g1', null, { found: true }),
      ev('realtor_listing_saved', 4.9 * H, 'g1', 'garrett'),
    ],
    profiles: [{ user_id: 'garrett', email: 'garrett@example.com', full_name: null, signup_at: at(4.9 * H), created_at: at(4.9 * H) }],
    places: new Map([['garrett', 'Holland, MI']]),
  }))
  assert.equal(r.counts.people, 1)
  assert.equal(r.counts.new, 1)
  const p = r.lists.new[0]!
  assert.equal(p.label, 'garrett@example.com')
  assert.equal(p.source, 'chatgpt · listing')
  assert.equal(p.got_to.realtors, 'Saved the listing (signed up)')
  assert.equal(p.place, 'Holland, MI')
  assert.equal(p.actions, 3)
  assert.deepEqual(p.products, ['realtors'])
  assert.equal(r.funnels.realtors[0]!.people, 1)
  assert.equal(r.funnels.realtors.find((s) => s.key === 'saved')!.people, 1)
})

test('admins and their browsers are left out; hidden people are listed apart', () => {
  const r = buildFocusReport(input({
    events: [
      ev('sb_step', 1 * H, 'admin-browser'),
      ev('shop_video_made', 1 * H, 's-x', 'admin-1'),
      ev('shop_video_made', 2 * H, 'c1', 'chanin'),
      ev('sb_step', 2 * H, 'real'),
    ],
    hidden: new Map([['u:chanin', 'friend']]),
  }))
  assert.equal(r.counts.people, 1)
  assert.equal(r.people[0]!.who, 's:real')
  assert.equal(r.hidden.length, 1)
  assert.equal(r.hidden[0]!.hidden_why, 'friend')
  assert.equal(r.funnels.smallbusiness[0]!.people, 1)
})

test('returning, repeat makers, most active and live now', () => {
  const D = 24 * H
  const r = buildFocusReport(input({
    events: [
      ev('sb_step', 3 * D, 'a'), ev('sb_step', 1 * D, 'a'), // guest back on another day
      ev('shop_saved', 2 * D, 'm1', 'maker'), ev('shop_video_made', 2 * D, 'm1', 'maker'), ev('shop_video_made', 0.5 * D, 'm1', 'maker'),
      ev('rv_open', 5 * 60_000, 'now'), // on the page right now
    ],
    profiles: [{ user_id: 'maker', email: 'maker@example.com', full_name: null, signup_at: at(20 * D), created_at: at(20 * D) }],
    videos: [
      { user_id: 'maker', product: 'smallbusiness', created_at: at(2 * D), saved: true },
      { user_id: 'maker', product: 'smallbusiness', created_at: at(0.5 * D), saved: false },
      { user_id: 'admin-1', product: 'smallbusiness', created_at: at(1 * D), saved: true },
    ],
  }))
  assert.deepEqual(r.lists.returning.map((p) => p.who).sort(), ['s:a', 'u:maker'])
  assert.deepEqual(r.lists.repeat_makers.map((p) => p.who), ['u:maker'])
  assert.equal(r.lists.most_active[0]!.who, 'u:maker')
  assert.equal(r.counts.videos, 2)
  assert.deepEqual(r.live.map((p) => p.who), ['s:now'])
  assert.equal(r.counts.new, 0)
})

test('activity before the range counts toward return days, not toward the range', () => {
  const D = 24 * H
  const r = buildFocusReport(input({ events: [ev('rv_open', 20 * D, 'old')] }))
  assert.equal(r.counts.people, 0)
})

test('the map counts people per product, and US states when known', () => {
  const r = buildFocusReport(input({
    visits: [
      visit('a', 1 * H, { region: 'CA' }),
      visit('b', 1 * H, { region: 'TX', landing_path: '/smallbusiness', path: '/smallbusiness' }),
      visit('c', 1 * H, { country: 'DE', landing_path: '/smallbusiness', path: '/smallbusiness' }),
      visit('d', 1 * H, { landing_path: '/', path: '/' }),
    ],
    events: [ev('page_view', 1 * H, 'd', null, { path: '/realtors' })],
  }))
  assert.deepEqual(r.map.countries.realtors, { US: 2 })
  assert.deepEqual(r.map.countries.smallbusiness, { US: 1, DE: 1 })
  assert.deepEqual(r.map.regions.realtors, { CA: 1 })
  assert.equal(r.map.region_known.realtors, 1)
  assert.equal(r.map.us_people.realtors, 2)
})
