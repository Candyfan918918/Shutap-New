import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PLACE, DEFAULT_WORDS, clampPlace, firstMissing, keptSeconds, moveCut, placeFor, placeWords, readWords, safeCut, shareWords } from './edit'

test('a cut moves half a second at a time and the shot keeps two seconds', () => {
  assert.deepEqual(moveCut({ start: 0, end: 0 }, 5, 'start', 0.7), { start: 0.5, end: 0 })
  assert.deepEqual(moveCut({ start: 0, end: 0 }, 5, 'start', 9), { start: 3, end: 0 })
  assert.deepEqual(moveCut({ start: 1, end: 0 }, 5, 'end', 9), { start: 1, end: 2 })
  assert.deepEqual(moveCut({ start: 1, end: 1 }, 5, 'start', -3), { start: 0, end: 1 })
  assert.equal(keptSeconds(5, { start: 1, end: 2 }), 2)
})

test('a shot at or under two seconds cannot be cut', () => {
  assert.deepEqual(moveCut({ start: 0, end: 0 }, 2, 'start', 1), { start: 0, end: 0 })
  assert.deepEqual(moveCut({ start: 0, end: 0 }, 2.3, 'end', 1), { start: 0, end: 0 })
  // 4.7 seconds: room for 2.5 in all, so the shot keeps 2.2
  assert.deepEqual(moveCut({ start: 0, end: 0 }, 4.7, 'start', 9), { start: 2.5, end: 0 })
})

test('the joiner never trusts a cut: not negative, never the whole clip', () => {
  assert.deepEqual(safeCut(null, 5), { start: 0, end: 0 })
  assert.deepEqual(safeCut({ start: 2, end: 1 }, 0), { start: 0, end: 0 })
  assert.deepEqual(safeCut({ start: -1, end: 9 }, 5), { start: 0, end: 4.5 })
  assert.deepEqual(safeCut({ start: 9, end: 9 }, 5), { start: 4.5, end: 0 })
})

test('words share one place until a shot gets its own', () => {
  assert.deepEqual(placeFor(null, 2), DEFAULT_PLACE)
  const moved = placeWords(DEFAULT_WORDS, 1, { x: 0.3, y: 0.4, scale: 1.5 })
  assert.deepEqual(placeFor(moved, 0), { x: 0.3, y: 0.4, scale: 1.5 })
  const own = placeWords(shareWords(moved, false, 1), 2, { x: 0.6, y: 0.2, scale: 1 })
  assert.deepEqual(placeFor(own, 2), { x: 0.6, y: 0.2, scale: 1 })
  assert.deepEqual(placeFor(own, 0), { x: 0.3, y: 0.4, scale: 1.5 })
  // back to one place: the shot on screen wins, the others are dropped
  const again = shareWords(own, true, 2)
  assert.deepEqual(placeFor(again, 0), { x: 0.6, y: 0.2, scale: 1 })
  assert.deepEqual(again.per, [])
})

test('words stay inside the frame and a sane size', () => {
  assert.deepEqual(clampPlace({ x: -1, y: 2, scale: 99 }), { x: 0.2, y: 0.92, scale: 2.6 })
  assert.deepEqual(clampPlace({ x: 0.5, y: 0.5, scale: 0.1 }), { x: 0.5, y: 0.5, scale: 0.5 })
})

test('a deleted shot leaves a gap to film', () => {
  assert.equal(firstMissing(['a', null, 'c']), 1)
  assert.equal(firstMissing(['a', 'b']), -1)
  assert.equal(firstMissing([null, null]), 0)
})

test('remembered words: anything odd gives the default', () => {
  assert.deepEqual(readWords(null), DEFAULT_WORDS)
  assert.deepEqual(readWords('{"all":{"x":"a"}}'), DEFAULT_WORDS)
  assert.deepEqual(readWords(JSON.stringify({ off: true, same: false, all: { x: 0.4, y: 0.3, scale: 2 }, per: [{ x: 1, y: 1, scale: 1 }] })), { off: true, same: true, all: { x: 0.4, y: 0.3, scale: 2 }, per: [] })
})
