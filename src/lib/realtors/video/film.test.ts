import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FACTS } from './facts'
import { cameraTestScript, clipKey, endCardFor, facingFor, filmedSoFar, prompterFor } from './film'
import { shotCount } from './shoots'

const FACTS = { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2', type: 'Single family' }

test('"Me and the property" opens the front camera only for the shots that say so; the other two never do', () => {
  assert.equal(facingFor('Front camera. Stand by the door.', 'me'), 'front')
  assert.equal(facingFor('Say it to the lens.', 'me'), 'front')
  assert.equal(facingFor('Pan slowly across the counters.', 'me'), 'back')
  assert.equal(facingFor('Front camera. Stand by the door.', 'voice'), 'back')
  assert.equal(facingFor('Front camera. Stand by the door.', 'text'), 'back')
})

test('the agent reads the line they say, or the words on screen when nobody speaks', () => {
  assert.deepEqual(prompterFor({ line: 'Just listed.', text: 'Alder Lane' }), { label: 'Say', words: 'Just listed.' })
  assert.deepEqual(prompterFor({ line: '', text: 'Just listed on Alder Lane' }), { label: 'On screen', words: 'Just listed on Alder Lane' })
})

test('the free end card is the listing: the address, then price, beds and baths as the sheet has them', () => {
  assert.deepEqual(endCardFor(FACTS), { name: '412 Alder Lane', place: '$2,150,000 · 3 bd · 2 ba' })
  assert.deepEqual(endCardFor({ ...FACTS, price: '', baths: '' }), { name: '412 Alder Lane', place: '3 bd' })
  assert.deepEqual(endCardFor({ ...FACTS, price: '', beds: '', baths: '' }), { name: '412 Alder Lane', place: '' })
})

test('kept shots belong to one script: the same script gives the same name, any change gives another', () => {
  const a = cameraTestScript(FACTS, { shoot: 'reveal', length: 15, rooms: [], tone: 'trust', camera: 'me' })
  const same = cameraTestScript(FACTS, { shoot: 'reveal', length: 15, rooms: [], tone: 'trust', camera: 'me' })
  assert.equal(clipKey(a, 'me'), clipKey(same, 'me'))
  assert.notEqual(clipKey(a, 'me'), clipKey(a, 'voice'))
  assert.notEqual(clipKey(a, 'me'), clipKey({ shots: a.shots.map((s, i) => (i === 1 ? { ...s, line: 'Another line.' } : s)) }, 'me'))
  assert.match(clipKey(a, 'me'), /^rv-3-[a-z0-9]+$/)
})

test('shots come back in order, up to the first one missing', () => {
  assert.deepEqual(filmedSoFar(['a', 'b', null, 'd']), ['a', 'b'])
  assert.deepEqual(filmedSoFar([null, 'b']), [])
  assert.deepEqual(filmedSoFar(['a', 'b', 'c']), ['a', 'b', 'c'])
})

test('the camera test has exactly the planned shots: 3, 5, or one per room and a closing shot', () => {
  for (const [shoot, length] of [['reveal', 15], ['invite', 30], ['tour', 60], ['tour', 30]] as const) {
    const s = cameraTestScript(FACTS, { shoot, length, rooms: [], tone: 'trust', camera: 'me' })
    assert.equal(s.shots.length, shotCount(shoot, length))
    assert.ok(s.shots.every((x) => x.room && x.move && x.text && x.line && x.seconds >= 2))
    assert.equal(facingFor(s.shots[0]!.move, 'me'), 'front')
  }
  assert.equal(cameraTestScript(FACTS, { shoot: 'tour', length: 60, rooms: [], tone: 'trust', camera: 'me' }).shots.length, 8)
  // nobody speaks: no line anywhere
  assert.ok(cameraTestScript(FACTS, { shoot: 'reveal', length: 15, rooms: [], tone: 'trust', camera: 'text' }).shots.every((x) => x.line === ''))
})

test('the teleprompter test has three takes of stand-in words long enough to scroll', async () => {
  const { needsPrompter } = await import('./guide')
  const s = cameraTestScript(FACTS, { shoot: 'rundown', length: 60, rooms: [], tone: 'trust', camera: 'me' })
  assert.equal(s.shots.length, 3)
  assert.ok(s.shots.every((x) => x.seconds === 20 && needsPrompter(x.line) && x.text.length > 0))
  assert.ok(s.shots.every((x) => facingFor(x.move, 'me') === 'front'))
})
