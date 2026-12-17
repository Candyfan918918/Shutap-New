import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quickPick } from './quick'
import { STATUS_KEYS, cameraAllowed, lengthAllowed, shootByKey } from './shoots'

test('"Shoot now" picks the first, shortest video of each status', () => {
  assert.deepEqual(quickPick('listed'), { shoot: 'reveal', length: 15, tone: 'funny', camera: 'voice' })
  assert.equal(quickPick('open').shoot, 'invite')
  assert.equal(quickPick('price').shoot, 'alert')
})

test('every pick is one the product offers: the video belongs to the status, and its length and camera are allowed', () => {
  for (const status of STATUS_KEYS) {
    const p = quickPick(status)
    assert.equal(shootByKey(p.shoot)!.status, status)
    assert.ok(lengthAllowed(p.shoot, p.length), `${p.shoot} ${p.length}`)
    assert.ok(cameraAllowed(p.shoot, p.camera), `${p.shoot} ${p.camera}`)
    assert.equal(p.length, 15)
  }
})
