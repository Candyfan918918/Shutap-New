import { test } from 'node:test'
import assert from 'node:assert/strict'
import { limitFor } from '../../entitlements'
import { CAMERAS, CAMERA_KEYS, LENGTHS, ROOM_KEYS, SHOOTS, STATUS_KEYS, TONE_KEYS, VIDEO_COUNT_KIND, cameraAllowed, defaultLength, lengthAllowed, lengthLabel, secondsPerShot, shootByKey, shootsFor, shotCount, tourRooms, unitFor } from './shoots'

test('three statuses, eight videos: 4 just listed, 3 open house, 1 price changed', () => {
  assert.deepEqual(STATUS_KEYS, ['listed', 'open', 'price'])
  assert.deepEqual(shootsFor('listed').map((s) => s.name), ['Quick reveal', 'The tour', 'Neighborhood and schools', 'The full rundown'])
  assert.deepEqual(shootsFor('open').map((s) => s.name), ['The invite', 'Open-house moment', 'Doors are open'])
  assert.deepEqual(shootsFor('price').map((s) => s.name), ['Price alert'])
  assert.equal(SHOOTS.length, 8)
})

test('lengths are 15, 30 and 60; defaults follow the brief; only the tour and the rundown are 60', () => {
  assert.deepEqual([...LENGTHS], [15, 30, 60])
  assert.deepEqual(SHOOTS.map((s) => [s.key, defaultLength(s.key)]), [['reveal', 15], ['tour', 60], ['neighborhood', 30], ['rundown', 60], ['invite', 15], ['moment', 15], ['doors', 15], ['alert', 15]])
  for (const s of SHOOTS) assert.equal(lengthAllowed(s.key, 60), s.key === 'tour' || s.key === 'rundown')
  assert.equal(lengthAllowed('rundown', 30), false)
  assert.equal(lengthAllowed('invite', 30), true)
  assert.equal(lengthAllowed('moment', 30), false)
  assert.equal(lengthAllowed('doors', 30), false)
  assert.equal(lengthAllowed('reveal', 7), false)
})

test('three tones and three camera choices, with "Me and the property" recommended', () => {
  assert.deepEqual(TONE_KEYS, ['funny', 'trust', 'luxury'])
  assert.deepEqual(CAMERAS.map((c) => c.name), ['Me and the property', 'Property only, my voiceover', 'Property only, no voice'])
  assert.deepEqual(CAMERAS.filter((c) => c.recommended).map((c) => c.key), ['me'])
})

test('shots follow the length: 15 sec is 3, 30 sec is 5', () => {
  for (const s of SHOOTS.filter((x) => x.key !== 'tour')) {
    if (lengthAllowed(s.key, 15)) assert.equal(shotCount(s.key, 15), 3)
    if (lengthAllowed(s.key, 30)) assert.equal(shotCount(s.key, 30), 5)
  }
})

test('the tour films every ticked room plus a closing shot; 30 seconds films four rooms', () => {
  assert.equal(ROOM_KEYS.length, 7)
  assert.equal(shotCount('tour', 60), 8)
  assert.equal(shotCount('tour', 30), 5)
  assert.equal(shotCount('tour', 60, ['kitchen', 'yard']), 3)
  assert.equal(shotCount('tour', 30, ['kitchen', 'yard']), 3)
  assert.equal(shotCount('tour', 60, []), 2)
  assert.deepEqual(tourRooms(['garage', 'front', 'nope'], 60), ['front', 'garage'])
  assert.deepEqual(tourRooms(ROOM_KEYS, 30), ['front', 'living', 'kitchen', 'primary'])
})

test('the label marks the difference: seconds and shots', () => {
  assert.equal(lengthLabel('invite', 15), '15 sec · 3 shots')
  assert.equal(lengthLabel('invite', 30), '30 sec · 5 shots')
  assert.equal(lengthLabel('tour', 60), '60 sec · 8 shots')
  assert.equal(lengthLabel('tour', 60, ['front', 'kitchen', 'yard']), '60 sec · 4 shots')
})

test('the full rundown is three takes of 20 seconds, read aloud', () => {
  assert.equal(shotCount('rundown', 60), 3)
  assert.equal(secondsPerShot(60, shotCount('rundown', 60)), 20)
  assert.equal(lengthLabel('rundown', 60), '60 sec · 3 takes')
  assert.equal(unitFor('rundown'), 'take')
  assert.equal(unitFor('tour'), 'shot')
  assert.equal(unitFor(undefined), 'shot')
  assert.deepEqual(CAMERA_KEYS.filter((c) => cameraAllowed('rundown', c)), ['me', 'voice'])
  for (const s of SHOOTS.filter((x) => x.key !== 'rundown')) for (const c of CAMERA_KEYS) assert.equal(cameraAllowed(s.key, c), true)
})

test('seconds are shared evenly and never under 2', () => {
  assert.equal(secondsPerShot(15, 3), 5)
  assert.equal(secondsPerShot(30, 5), 6)
  assert.equal(secondsPerShot(60, 8), 8)
  assert.equal(secondsPerShot(15, 12), 2)
})

test('one count across products: a realtor video uses the small-business video limits', () => {
  assert.equal(VIDEO_COUNT_KIND, 'shopvideo')
  assert.deepEqual(limitFor(VIDEO_COUNT_KIND, 'free'), { cap: 3, period: 'ever' })
  assert.deepEqual(limitFor(VIDEO_COUNT_KIND, 'basic'), { cap: 1, period: 'day' })
  assert.equal(limitFor(VIDEO_COUNT_KIND, 'guest').cap, 0)
})

test('unknown videos are refused', () => {
  assert.equal(shootByKey('sold'), null)
  assert.equal(shootByKey('tour')?.name, 'The tour')
})
