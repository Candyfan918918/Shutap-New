// Shutap for Realtors, the video product (Dec 5 2026): how many listing
// links a caller may have read in a day. Server only; the database client
// is passed in so the rule can be tested without one.
//
// A link read fetches someone else's page, and it works before sign-up, so
// it is capped: a visitor who has not signed up gets room for a retry, an
// account gets room for a few listings, and all the guests on one network
// share a ceiling. Pasted text is read without a fetch and is not counted.
export const READS_A_DAY = { guest: 4, account: 12, network: 12 } as const

/** Who is reading: 'user:<id>' with the account, or 'anon:<browser id>'. */
export type Reader = { subject: string; userId: string | null }

/** The table is not there: the slice 0 database file has not been run. */
export const missingTable = (e: { code?: string; message?: string } | null | undefined): boolean =>
  !!e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message ?? ''))

/** May this caller have a link read now? Counts the read when they may.
 *  A count that cannot be read refuses: nothing is fetched on a guess.
 *  `net` is the guest's network key, when the request gave one. */
export async function takeRead(admin: any, who: Reader, host: string, day: string, net: string | null): Promise<'ok' | 'limit' | 'not_set_up' | 'error'> {
  const used = async (subject: string) => admin.from('realtor_reads').select('id', { count: 'exact', head: true }).eq('subject', subject).eq('day', day)
  const mine = await used(who.subject)
  if (mine.error) { console.error('[realtors-video] read count failed', mine.error.message); return missingTable(mine.error) ? 'not_set_up' : 'error' }
  if ((mine.count ?? 0) >= (who.userId ? READS_A_DAY.account : READS_A_DAY.guest)) return 'limit'
  const rows: Record<string, unknown>[] = [{ subject: who.subject, user_id: who.userId, day, host }]
  if (!who.userId && net) {
    const theirs = await used(net)
    if (theirs.error) return 'error'
    if ((theirs.count ?? 0) >= READS_A_DAY.network) return 'limit'
    rows.push({ subject: net, user_id: null, day, host })
  }
  const { error } = await admin.from('realtor_reads').insert(rows)
  if (error) { console.error('[realtors-video] read insert failed', error.message); return 'error' }
  return 'ok'
}
