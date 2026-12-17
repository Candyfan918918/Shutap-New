import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkQuick, quickPayload, signQuick } from './quick-sign'
import { quickPick } from './quick'

const shots = [
  { room: 'Front of the house', move: 'Walk slowly toward the door.', seconds: 5, line: 'Just listed.', text: 'JUST LISTED', how: 'Say it plainly.' },
  { room: 'Kitchen', move: 'Pan left to right.', seconds: 5, line: 'Four beds, three baths.', text: '4 BD · 3 BA' },
  { room: 'Back yard', move: 'Hold steady.', seconds: 5, line: 'Come see it.', text: 'COME SEE IT' },
]
const pick = quickPick('listed')

test('a script signed by the server checks out, with the same home, pick and shots', async () => {
  const p = quickPayload('412 Alder Lane', pick, shots)
  const sig = await signQuick(p, 'secret')
  assert.match(sig, /^[0-9a-f]{64}$/)
  assert.equal(await checkQuick(p, sig, 'secret'), true)
  // the address is the same home however it is cased or spaced at the ends
  assert.equal(await checkQuick(quickPayload('  412 ALDER LANE ', pick, shots), sig, 'secret'), true)
})

test('a changed line, another home, another pick, another secret or a made-up signature is refused', async () => {
  const p = quickPayload('412 Alder Lane', pick, shots)
  const sig = await signQuick(p, 'secret')
  const edited = shots.map((s, i) => (i === 1 ? { ...s, line: 'Perfect for families.' } : s))
  assert.equal(await checkQuick(quickPayload('412 Alder Lane', pick, edited), sig, 'secret'), false)
  assert.equal(await checkQuick(quickPayload('9 Other Street', pick, shots), sig, 'secret'), false)
  assert.equal(await checkQuick(quickPayload('412 Alder Lane', { ...pick, tone: 'luxury' }, shots), sig, 'secret'), false)
  assert.equal(await checkQuick(p, sig, 'other'), false)
  assert.equal(await checkQuick(p, 'f'.repeat(64), 'secret'), false)
  assert.equal(await checkQuick(p, 'nonsense', 'secret'), false)
  assert.equal(await checkQuick(p, sig, ''), false)
})

test('signing without a secret fails loudly: nothing is ever signed with an empty key', async () => {
  await assert.rejects(() => signQuick('x', ''))
})
