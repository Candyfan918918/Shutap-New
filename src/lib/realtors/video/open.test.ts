import { test } from 'node:test'
import assert from 'node:assert/strict'
import { realtorsVideoOpenFor } from './open'

const db = (answer: { data?: unknown; error?: unknown } | Error) => {
  const calls: unknown[] = []
  return { calls, rpc: async (name: string, args: unknown) => { calls.push([name, args]); if (answer instanceof Error) throw answer; return answer } }
}

test('dark: a visitor and a signed-in agent are refused, an admin is let in', async () => {
  assert.equal(await realtorsVideoOpenFor(db({ data: true }), null, {}), false)
  assert.equal(await realtorsVideoOpenFor(db({ data: false }), 'u1', {}), false)
  const admin = db({ data: true })
  assert.equal(await realtorsVideoOpenFor(admin, 'u2', {}), true)
  assert.deepEqual(admin.calls, [['has_role', { _user_id: 'u2', _role: 'admin' }]])
})

test('a role that cannot be read is not an admin', async () => {
  assert.equal(await realtorsVideoOpenFor(db({ data: true, error: { message: 'down' } }), 'u1', {}), false)
  assert.equal(await realtorsVideoOpenFor(db(new Error('network')), 'u1', {}), false)
})

test('once the flag is on it is open to everyone, and nobody is looked up', async () => {
  const d = db({ data: false })
  assert.equal(await realtorsVideoOpenFor(d, null, { SHUTAP_FLAG_REALTORSVIDEO: '1' }), true)
  assert.equal(await realtorsVideoOpenFor(d, 'u1', { SHUTAP_FLAG_REALTORSVIDEO: '1' }), true)
  assert.deepEqual(d.calls, [])
})
