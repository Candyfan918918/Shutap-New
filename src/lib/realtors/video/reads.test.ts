import { test } from 'node:test'
import assert from 'node:assert/strict'
import { READS_A_DAY, missingTable, takeRead } from './reads'

/** A stand-in for the database: rows in memory, the same calls the rule makes. */
function fakeDb(opts: { countError?: { code?: string; message?: string }; insertError?: { message: string } } = {}) {
  const rows: { subject: string; day: string; user_id: string | null; host: string }[] = []
  const admin = {
    from: (table: string) => {
      assert.equal(table, 'realtor_reads')
      return {
        select: () => {
          const want: Record<string, string> = {}
          const q: any = { eq: (k: string, v: string) => { want[k] = v; return q }, then: (ok: (r: unknown) => unknown) => Promise.resolve(opts.countError ? { count: null, error: opts.countError } : { count: rows.filter((r) => r.subject === want.subject && r.day === want.day).length, error: null }).then(ok) }
          return q
        },
        insert: async (add: typeof rows) => { if (opts.insertError) return { error: opts.insertError }; rows.push(...add); return { error: null } },
      }
    },
  }
  return { admin, rows }
}
const quiet = async <T>(run: () => Promise<T>): Promise<T> => { const was = console.error; console.error = () => {}; try { return await run() } finally { console.error = was } }

test('a guest gets four link reads a day, an account twelve', async () => {
  const { admin, rows } = fakeDb()
  const guest = { subject: 'anon:b1', userId: null }
  for (let i = 0; i < READS_A_DAY.guest; i++) assert.equal(await takeRead(admin, guest, 'zillow.com', '2026-12-05', null), 'ok')
  assert.equal(await takeRead(admin, guest, 'zillow.com', '2026-12-05', null), 'limit')
  assert.equal(rows.length, 4)
  // a new day starts over
  assert.equal(await takeRead(admin, guest, 'zillow.com', '2026-12-06', null), 'ok')
  const agent = { subject: 'user:u1', userId: 'u1' }
  for (let i = 0; i < READS_A_DAY.account; i++) assert.equal(await takeRead(admin, agent, 'redfin.com', '2026-12-05', 'ip:x'), 'ok')
  assert.equal(await takeRead(admin, agent, 'redfin.com', '2026-12-05', 'ip:x'), 'limit')
  // an account is never counted against a network
  assert.equal(rows.filter((r) => r.subject === 'ip:x').length, 0)
})

test('guests on one network share twelve a day, however many browsers', async () => {
  const { admin, rows } = fakeDb()
  let ok = 0
  for (let b = 0; b < 6; b++) for (let i = 0; i < 3; i++) if ((await takeRead(admin, { subject: `anon:b${b}`, userId: null }, 'zillow.com', '2026-12-05', 'ip:n1')) === 'ok') ok++
  assert.equal(ok, READS_A_DAY.network)
  assert.equal(rows.filter((r) => r.subject === 'ip:n1').length, READS_A_DAY.network)
  // another network is not held by it
  assert.equal(await takeRead(admin, { subject: 'anon:z', userId: null }, 'zillow.com', '2026-12-05', 'ip:n2'), 'ok')
})

test('a count that cannot be read refuses, and a missing table says so', async () => {
  await quiet(async () => {
    const who = { subject: 'user:u1', userId: 'u1' }
    assert.equal(await takeRead(fakeDb({ countError: { message: 'timeout' } }).admin, who, 'x.com', 'd', null), 'error')
    assert.equal(await takeRead(fakeDb({ countError: { code: '42P01', message: 'relation "realtor_reads" does not exist' } }).admin, who, 'x.com', 'd', null), 'not_set_up')
    assert.equal(await takeRead(fakeDb({ countError: { code: 'PGRST205', message: "Could not find the table 'public.realtor_reads' in the schema cache" } }).admin, who, 'x.com', 'd', null), 'not_set_up')
    assert.equal(await takeRead(fakeDb({ insertError: { message: 'nope' } }).admin, who, 'x.com', 'd', null), 'error')
  })
  assert.equal(missingTable(null), false)
  assert.equal(missingTable({ message: 'permission denied' }), false)
})
