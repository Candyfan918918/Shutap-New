import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QUICK_EVENTS, quickReport, quickShootSeen } from './quickshoot'
import { isVideoEvent } from './realtors/video/funnel'
import type { FunnelEvent } from './shops/funnel'

const ev = (who: string, name: string, properties: Record<string, unknown> | null = null): FunnelEvent => ({ who, name, properties })

test('the new first run is seen by admins while the flag is off, and by everyone once it is on', () => {
  assert.equal(quickShootSeen({ quickshoot: false }, false), false)
  assert.equal(quickShootSeen({ quickshoot: false }, true), true)
  assert.equal(quickShootSeen({ quickshoot: true }, false), true)
  assert.equal(quickShootSeen(null, false), false)
  assert.equal(quickShootSeen(undefined, true), true)
})

test('event names keep each product\'s prefix, so the admin pages that filter by it still see them', () => {
  for (const name of Object.values(QUICK_EVENTS.smallbusiness)) assert.ok(name.startsWith('sb_'), name)
  for (const name of Object.values(QUICK_EVENTS.realtors)) { assert.ok(name.startsWith('rv_'), name); assert.ok(isVideoEvent(name), name) }
  const all = [...Object.values(QUICK_EVENTS.smallbusiness), ...Object.values(QUICK_EVENTS.realtors)]
  assert.equal(new Set(all).size, all.length)
})

test('with no taps yet, every count is zero', () => {
  assert.deepEqual(quickReport([], 'realtors'), { shoot_now: 0, customize: 0, shoot_now_people: 0, customize_people: 0, rows: [], changes: [], line_sheet_opened: 0, line_changed: 0, flips: 0 })
})

test('counts the two buttons, the menu rows, line changes and flips, for the right product only', () => {
  const events = [
    ev('a', 'rv_quick_choice', { choice: 'shoot' }),
    ev('a', 'rv_quick_choice', { choice: 'shoot' }),
    ev('b', 'rv_quick_choice', { choice: 'customize' }),
    ev('b', 'rv_custom_row', { row: 'tone' }),
    ev('b', 'rv_custom_row', { row: 'tone' }),
    ev('b', 'rv_custom_row', { row: 'length' }),
    ev('b', 'rv_custom_change', { row: 'tone', to: 'funny' }),
    ev('a', 'rv_line_sheet', { shot: 1, how: 'open' }),
    ev('a', 'rv_line_sheet', { shot: 1, how: 'another' }),
    ev('a', 'rv_line_sheet', { shot: 2, how: 'open' }),
    ev('a', 'rv_flip', { to: 'front' }),
    ev('c', 'sb_quick_choice', { choice: 'shoot' }),
    ev('c', 'sb_flip', { to: 'back' }),
  ]
  assert.deepEqual(quickReport(events, 'realtors'), {
    shoot_now: 2, customize: 1, shoot_now_people: 1, customize_people: 1,
    rows: [{ what: 'tone', n: 2 }, { what: 'length', n: 1 }], changes: [{ what: 'tone', n: 1 }],
    line_sheet_opened: 2, line_changed: 1, flips: 1,
  })
  const sb = quickReport(events, 'smallbusiness')
  assert.equal(sb.shoot_now, 1); assert.equal(sb.customize, 0); assert.equal(sb.flips, 1); assert.deepEqual(sb.rows, [])
})
