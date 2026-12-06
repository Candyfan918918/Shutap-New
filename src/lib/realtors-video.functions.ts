// Shutap for Realtors, the video product (Dec 5 2026): the server functions.
// Dark until the realtorsvideo flag is on; an admin can use it while it is
// dark so the founder tests end to end first.
//
// Slice 1: read a listing from a link or pasted text into the fact sheet,
// and save the sheet once the agent has confirmed it. Scripts, filming and
// the finished video come in later slices.
//
// What is stored: the fact sheet as the agent confirmed it (a listing's
// address and facts are what the videos are about: the same planned
// exception to the Scrubber as the realtor kit and small business), the
// link, and the chips. The page's own text is read on the server to fill
// the sheet and is not stored or sent to the browser.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { CHIP_MAX, DETAILS_MAX, FACT_KEYS, SAY_MAX, cleanChips, cleanFacts, detailsFromText, factsFromListing, safeListingUrl, statusFromListing, type Facts } from './realtors/video/facts'
import { missingTable, takeRead, type Reader } from './realtors/video/reads'
import { STATUS_KEYS, type SaleStatus } from './realtors/video/shoots'

function isAnon(context: unknown): boolean {
  return !!(context as { claims?: { is_anonymous?: boolean } }).claims?.is_anonymous
}

async function adminDb(): Promise<any> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
  return supabaseAdmin
}

/** Who is reading a listing. Reading works before sign-up, so it cannot
 *  require an account: a signed-in agent is named by their account, anyone
 *  else by their browser's guest id. A caller with neither is refused. */
async function reader(anonSessionId: string | null): Promise<Reader | null> {
  const { resolveJokeIdentity } = await import('./jokes/session.server')
  const id = await resolveJokeIdentity(anonSessionId)
  if (id.userId && !id.isAnonymousUser) return { subject: 'user:' + id.userId, userId: id.userId }
  return id.subjectKey && id.subjectKey !== 'anon:unknown' ? { subject: id.subjectKey, userId: null } : null
}

/** Count a link read for this caller today, when they may have one. */
async function countRead(admin: any, who: Reader, host: string): Promise<'ok' | 'limit' | 'not_set_up' | 'error'> {
  const { today } = await import('./bits/tier.server')
  const { ipSubjectKey } = await import('./jokes/session.server')
  return takeRead(admin, who, host, today().day, who.userId ? null : ipSubjectKey())
}

/** An event under the account when there is one, else under the guest
 *  browser's id. Never the address or any other fact of the listing. */
async function track(admin: any, who: Reader, name: string, properties: Record<string, unknown>): Promise<void> {
  await admin.from('events').insert({ user_id: who.userId, session_id: who.userId ? null : who.subject.replace(/^anon:/, ''), name, product: 'realtors', properties: { product: 'realtors', surface: 'video', ...properties } }).then(() => {}, () => {})
}

const filled = (f: Facts) => FACT_KEYS.filter((k) => f[k]).length

export type ListingSheet = {
  source: 'link' | 'pasted'
  url: string | null
  /** the site the link is on, for "Read from …" */
  host: string | null
  facts: Facts
  /** what the listing's own words back, for "Your videos can mention" */
  details: string[]
  status: SaleStatus
  /** false when the listing's own page says pending or sold */
  filmable: boolean
}
export type ReadListingSheetResult =
  | ({ ok: true } & ListingSheet)
  | { ok: false; reason: 'off' | 'bad_link' | 'blocked' | 'not_found' | 'slow_down' | 'not_set_up' | 'unavailable'; host?: string }

/** Read a listing into the fact sheet, from a link or from pasted text.
 *  Works before sign-up. Every failure is one the screen answers with
 *  "paste the text" or "type it in". */
export const readListingSheet = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ url: z.string().trim().max(2000).optional(), text: z.string().max(12000).optional(), anon_session_id: z.string().max(64).optional() }).parse(d))
  .handler(async ({ data }): Promise<ReadListingSheetResult> => {
    const admin = await adminDb()
    const who = await reader(data.anon_session_id ?? null)
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, who?.userId ?? null))) return { ok: false, reason: 'off' }
    if (!who) return { ok: false, reason: 'unavailable' }
    const { readListingText, readListingUrl } = await import('./realtors/read.server')
    const pasted = (data.text ?? '').trim()
    let source: 'link' | 'pasted'
    let url: string | null = null
    let host: string | null = null
    let r: Awaited<ReturnType<typeof readListingUrl>>
    if (pasted) {
      source = 'pasted'
      r = readListingText(pasted)
    } else {
      source = 'link'
      url = safeListingUrl(data.url ?? '')
      if (!url) return { ok: false, reason: 'bad_link' }
      host = new URL(url).hostname.replace(/^www\./, '')
      const may = await countRead(admin, who, host)
      if (may !== 'ok') return { ok: false, reason: may === 'limit' ? 'slow_down' : may === 'not_set_up' ? 'not_set_up' : 'unavailable' }
      r = await readListingUrl(url)
    }
    if (!r.ok) {
      await track(admin, who, 'realtor_listing_read', { via: source, host, found: false, reason: r.reason })
      if (r.reason === 'bad_url') return { ok: false, reason: 'bad_link' }
      return { ok: false, reason: r.reason === 'blocked' ? 'blocked' : 'not_found', ...(host ? { host } : {}) }
    }
    // The listing's own words: its description, or everything the agent
    // pasted. The rest of a fetched page also names other homes, so only its
    // labelled values are read and no "can mention" chip comes from it.
    const own = r.how === 'text' ? r.text ?? r.listing.description : r.listing.description
    const facts = factsFromListing(r.listing, r.how === 'text' ? '' : r.text ?? '', own)
    const details = detailsFromText(own).map((d) => d.label)
    const { status, filmable } = statusFromListing(r.listing)
    await track(admin, who, 'realtor_listing_read', { via: source, host, found: true, how: r.how, facts: filled(facts), details: details.length, status, filmable })
    return { ok: true, source, url, host, facts, details, status, filmable }
  })

const Chips = (max: number) => z.array(z.string().max(CHIP_MAX * 2)).max(max * 2)
const SheetIn = z.object({
  id: z.string().uuid().optional(),
  source: z.enum(['link', 'pasted', 'typed']),
  url: z.string().max(2000).nullable().optional(),
  facts: z.record(z.string(), z.string().max(400)),
  details: Chips(DETAILS_MAX),
  must_say: Chips(SAY_MAX),
  never_say: Chips(SAY_MAX),
  status: z.enum(STATUS_KEYS).nullable().optional(),
})

export type SavedListing = { id: string; source: 'link' | 'pasted' | 'typed'; url: string | null; facts: Facts; details: string[]; must_say: string[]; never_say: string[]; status: SaleStatus }
export type SaveListingResult = { ok: true; listing: SavedListing } | { ok: false; reason: 'off' | 'sign_in' | 'no_address' | 'not_set_up' | 'failed' }

const asSaved = (row: any): SavedListing => ({
  id: row.id, source: row.source === 'pasted' || row.source === 'typed' ? row.source : 'link', url: row.url ?? null, facts: cleanFacts((row.facts ?? {}) as Record<string, unknown>),
  details: cleanChips(Array.isArray(row.details) ? row.details : [], DETAILS_MAX), must_say: cleanChips(Array.isArray(row.must_say) ? row.must_say : [], SAY_MAX), never_say: cleanChips(Array.isArray(row.never_say) ? row.never_say : [], SAY_MAX),
  status: STATUS_KEYS.includes(row.status) ? row.status : 'listed',
})

/** Save the fact sheet as the agent confirmed it: "Yes, that's the listing".
 *  What the agent changed or added is kept as typed. The same link saved
 *  again updates the listing instead of making a second one. */
export const saveMyListing = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ listing: SheetIn }).parse(d))
  .handler(async ({ data, context }): Promise<SaveListingResult> => {
    if (isAnon(context)) return { ok: false, reason: 'sign_in' }
    const { userId } = context as { userId: string }
    const admin = await adminDb()
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, userId))) return { ok: false, reason: 'off' }
    const l = data.listing
    const facts = cleanFacts(l.facts)
    if (facts.address.length < 3) return { ok: false, reason: 'no_address' }
    const url = l.source === 'link' ? safeListingUrl(l.url ?? '') : null
    const now = new Date().toISOString()
    const row = {
      // where it was read from: the site's name for a link, else 'pasted' or 'typed'
      user_id: userId, source: url ? new URL(url).hostname.replace(/^www\./, '') : l.source === 'pasted' ? 'pasted' : 'typed', url, facts,
      details: cleanChips(l.details, DETAILS_MAX), must_say: cleanChips(l.must_say, SAY_MAX), never_say: cleanChips(l.never_say, SAY_MAX),
      status: l.status ?? 'listed', updated_at: now,
    }
    let id = l.id ?? null
    if (id) {
      const { data: own, error } = await admin.from('realtor_listings').select('id').eq('id', id).eq('user_id', userId).maybeSingle()
      if (error) return { ok: false, reason: missingTable(error) ? 'not_set_up' : 'failed' }
      if (!own) id = null
    }
    if (!id && url) {
      const { data: same, error } = await admin.from('realtor_listings').select('id').eq('user_id', userId).eq('url', url).order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (error) return { ok: false, reason: missingTable(error) ? 'not_set_up' : 'failed' }
      id = (same as { id: string } | null)?.id ?? null
    }
    const q = id
      ? admin.from('realtor_listings').update(row).eq('id', id).eq('user_id', userId).select('*').maybeSingle()
      : admin.from('realtor_listings').insert({ ...row, read_at: l.source === 'typed' ? null : now }).select('*').maybeSingle()
    const { data: saved, error } = await q
    if (error || !saved) {
      if (error) console.error('[realtors-video] listing save failed', error.message)
      return { ok: false, reason: missingTable(error) ? 'not_set_up' : 'failed' }
    }
    await track(admin, { subject: 'user:' + userId, userId }, 'realtor_listing_saved', { source: row.source, again: !!id, facts: filled(facts), details: row.details.length, must_say: row.must_say.length, never_say: row.never_say.length, status: row.status })
    return { ok: true, listing: asSaved(saved) }
  })

/** The agent's most recent listing, for coming back on another phone. */
export const getMyListing = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({}).parse(d ?? {}))
  .handler(async ({ context }): Promise<{ listing: SavedListing | null }> => {
    if (isAnon(context)) return { listing: null }
    const { userId } = context as { userId: string }
    const admin = await adminDb()
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, userId))) return { listing: null }
    const { data } = await admin.from('realtor_listings').select('*').eq('user_id', userId).order('updated_at', { ascending: false }).limit(1).maybeSingle()
    return { listing: data ? asSaved(data) : null }
  })
