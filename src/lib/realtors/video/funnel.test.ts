import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REALTOR_FUNNEL_STEPS, isVideoEvent, realtorFunnel, tally, type FunnelEvent } from './funnel'

const e = (who: string, name: string, properties: Record<string, unknown> = {}): FunnelEvent => ({ who, name, properties })

test('the funnel counts distinct people at each step, from the first screen to a saved video', () => {
  const events = [
    e('a', 'rv_open'), e('a', 'realtor_listing_read', { found: true }), e('a', 'rv_confirm'), e('a', 'realtor_listing_saved'), e('a', 'rv_video'), e('a', 'realtor_script_written'), e('a', 'realtor_script_written'),
    e('a', 'rv_film_tap'), e('a', 'rv_camera', { ok: true }), e('a', 'rv_shot', { n: 2, of: 3 }), e('a', 'rv_shot', { n: 3, of: 3 }), e('a', 'realtor_video_made'), e('a', 'realtor_video_saved'),
    // b's link was blocked, so they typed it in, and stopped at the camera
    e('b', 'rv_step', { step: 'link' }), e('b', 'realtor_listing_read', { found: false, reason: 'blocked' }), e('b', 'rv_type_it_in'), e('b', 'rv_confirm'), e('b', 'realtor_listing_saved'), e('b', 'rv_video'), e('b', 'realtor_script_written'), e('b', 'rv_film_tap'), e('b', 'rv_camera', { ok: false }), e('b', 'rv_shot', { n: 2, of: 8 }),
    e('c', 'rv_open'),
  ]
  const rows = realtorFunnel(events)
  assert.deepEqual(rows.map((r) => r.people), [3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1])
  assert.equal(rows[0]!.ofFirst, null)
  assert.equal(rows[1]!.ofFirst, 66.7)
  assert.equal(rows[7]!.ofPrevious, 50)
  assert.equal(rows.length, REALTOR_FUNNEL_STEPS.length)
  assert.deepEqual(realtorFunnel([]).map((r) => r.people), REALTOR_FUNNEL_STEPS.map(() => 0))
  assert.deepEqual(tally(events, 'realtor_listing_read', 'reason'), [{ what: 'unknown', n: 1 }, { what: 'blocked', n: 1 }])
})

test('only the video product\'s events are counted: the kit files under the same product name', () => {
  assert.ok(isVideoEvent('rv_step') && isVideoEvent('realtor_video_made'))
  assert.ok(!isVideoEvent('kit_written') && !isVideoEvent('listing_read') && !isVideoEvent('sb_step'))
})
