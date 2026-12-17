import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QUICK_SHOP, quickSkitPayload, skitLineOf, withSkitLine } from './quick'
import { checkQuick, signQuick } from '../realtors/video/quick-sign'
import type { Skit } from './skit'

const skit = { source: 'business', title: 'Also me', pitch: 'The owner does every job.', hook: 'Owner? Me.', shots: [{ text: 'Owner? Me.', action: 'Selfie at your counter.' }, { text: 'Staff? Also me.', action: 'Film your stack of orders.' }, { text: 'My Secret Santa? Me.', action: 'Film the tag on one gift.' }], word: 'also me', caption: 'One person, every job.' } as unknown as Skit

test('"Shoot now" defaults: me on camera, the friendly voice, the shortest video, no code word', () => {
  assert.deepEqual(QUICK_SHOP, { voice: 'warm', length: 7, camera: 'me', offer: 'none', offer_text: '' })
})

test('a guest skit signed for one business is taken back only as written, for that business', async () => {
  const shop = { name: 'Juniper Gift Shop', city: 'Menlo Park' }
  const sig = await signQuick(quickSkitPayload(shop, skit), 's')
  assert.equal(await checkQuick(quickSkitPayload({ name: ' juniper gift shop ', city: 'MENLO PARK' }, skit), sig, 's'), true)
  assert.equal(await checkQuick(quickSkitPayload({ name: 'Other Shop', city: 'Menlo Park' }, skit), sig, 's'), false)
  const edited = { ...skit, shots: skit.shots.map((s, i) => (i === 2 ? { ...s, text: 'Something typed in.' } : s)) } as Skit
  assert.equal(await checkQuick(quickSkitPayload(shop, edited), sig, 's'), false)
})

test('"Change this line": one line changes, the rest stays, and only the new signature takes the changed skit', async () => {
  const shop = { name: 'Juniper Gift Shop', city: 'Menlo Park' }
  assert.equal(skitLineOf(skit, 'hook'), 'Owner? Me.')
  assert.equal(skitLineOf(skit, 'shot2'), 'Staff? Also me.')
  const hook = withSkitLine(skit, 'hook', 'POV: the whole team is me')
  assert.equal(hook.hook, 'POV: the whole team is me')
  assert.deepEqual(hook.shots, skit.shots)
  const s3 = withSkitLine(skit, 'shot3', 'Secret Santa? Plot twist: me.')
  assert.deepEqual(s3.shots.map((s) => s.text), ['Owner? Me.', 'Staff? Also me.', 'Secret Santa? Plot twist: me.'])
  assert.equal(s3.shots[2]!.action, skit.shots[2]!.action, 'what to film stays')
  assert.equal(skit.shots[2]!.text, 'My Secret Santa? Me.', 'the original is not changed')
  const old = await signQuick(quickSkitPayload(shop, skit), 's')
  const fresh = await signQuick(quickSkitPayload(shop, s3), 's')
  assert.equal(await checkQuick(quickSkitPayload(shop, s3), old, 's'), false)
  assert.equal(await checkQuick(quickSkitPayload(shop, s3), fresh, 's'), true)
})
