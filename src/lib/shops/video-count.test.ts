// The one video count (small business and realtor together), as the plan
// panel, the small-business gate and the realtor gate all read it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { limitFor } from '../entitlements'
import { videosUsed } from './usage.server'
import { skitAllowance } from './allowance'
import { mayFilm } from '../realtors/video/plan'
import { today } from '../bits/tier.server'

type Row = { user_id: string; tier: string; day: string; product: string }
/** A stand-in for the table that answers the same filters the count uses. */
function db(rows: Row[]) {
  return {
    from() {
      let r = rows
      const q: any = {
        select: () => q,
        eq: (k: keyof Row, v: string) => { r = r.filter((x) => x[k] === v); return q },
        neq: (k: keyof Row, v: string) => { r = r.filter((x) => x[k] !== v); return q },
        then: (f: (a: { count: number; error: null }) => unknown) => Promise.resolve({ count: r.length, error: null }).then(f),
      }
      return q
    },
  }
}
const day = today().day
const rows: Row[] = [
  { user_id: 'a', tier: 'free', day: '2026-11-21', product: 'smallbusiness' },
  { user_id: 'a', tier: 'free', day, product: 'realtors' },
  { user_id: 'a', tier: 'sample', day, product: 'realtors' },
  { user_id: 'b', tier: 'free', day, product: 'smallbusiness' },
]

  test('Free counts every video ever, both products, never a sample try or someone else’s', async () => {
    assert.equal(await videosUsed(db(rows), 'a', 'free'), 2)
  })
  test('Basic counts only today (Pacific), both products', async () => {
    assert.equal(await videosUsed(db(rows), 'a', 'basic'), 1)
    assert.equal(await videosUsed(db(rows.filter((r) => r.day !== day)), 'a', 'basic'), 0)
  })
  test('the caps: Free 3 in total, paid 1 a day, Pro none', () => {
    assert.deepEqual(limitFor('shopvideo', 'free'), { cap: 3, period: 'ever' })
    assert.deepEqual(limitFor('shopvideo', 'basic'), { cap: 1, period: 'day' })
    assert.equal(limitFor('shopvideo', 'pro').cap, null)
  })
  test('both products stop at the same number', () => {
    for (const [used, cap, open] of [[2, 3, true], [3, 3, false], [0, 1, true], [1, 1, false]] as const) {
      const videos = { used, cap, period: 'ever' as const }
      assert.equal(skitAllowance({ tier: 'free', videos, sets_today: 0, sets_cap: 4 }).ok, open)
      assert.equal(mayFilm({ tier: 'free', videos, scripts_today: 0, scripts_cap: 12 }, false), open)
    }
  })
