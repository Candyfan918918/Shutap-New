import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFlags, NO_FLAGS } from './flags'

test('every launched flag defaults on, small business included (opened Nov 21 2026); the realtor video product is dark', () => { assert.deepEqual(readFlags({}), NO_FLAGS); assert.deepEqual(NO_FLAGS, { realtors: true, ondemand: true, newnav: true, toasts: true, smallbusiness: true, realtorsvideo: false }) })
test('SHUTAP_FLAG_<NAME>=0 is the kill switch; anything else leaves it on', () => {
  assert.deepEqual(readFlags({ SHUTAP_FLAG_REALTORS: '1', SHUTAP_FLAG_ONDEMAND: 'true', SHUTAP_FLAG_NEWNAV: '0' }), { realtors: true, ondemand: true, newnav: false, toasts: true, smallbusiness: true, realtorsvideo: false })
})
test('SHUTAP_FLAG_TOASTS=0 switches Toasts off again', () => {
  assert.equal(readFlags({ SHUTAP_FLAG_TOASTS: '0' }).toasts, false)
  assert.equal(readFlags({ SHUTAP_FLAG_TOASTS: '1' }).toasts, true)
})
test('small business is open; SHUTAP_FLAG_SMALLBUSINESS=0 switches it off again', () => {
  assert.equal(readFlags({}).smallbusiness, true)
  assert.equal(readFlags({ SHUTAP_FLAG_SMALLBUSINESS: '0' }).smallbusiness, false)
  assert.equal(readFlags({ SHUTAP_FLAG_SMALLBUSINESS: '1' }).smallbusiness, true)
})
test('the realtor video product is dark until SHUTAP_FLAG_REALTORSVIDEO=1, and never touches the live kit flag', () => {
  assert.equal(readFlags({}).realtorsvideo, false)
  assert.equal(readFlags({ SHUTAP_FLAG_REALTORSVIDEO: '0' }).realtorsvideo, false)
  assert.equal(readFlags({ SHUTAP_FLAG_REALTORSVIDEO: 'yes' }).realtorsvideo, false)
  assert.equal(readFlags({ SHUTAP_FLAG_REALTORSVIDEO: '1' }).realtorsvideo, true)
  assert.equal(readFlags({ SHUTAP_FLAG_REALTORSVIDEO: 'true' }).realtorsvideo, true)
  assert.equal(readFlags({ SHUTAP_FLAG_REALTORSVIDEO: '1' }).realtors, true)
  assert.equal(readFlags({}).realtors, true)
})
