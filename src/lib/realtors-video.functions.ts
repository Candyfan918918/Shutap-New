// Shutap for Realtors, the video product (Dec 5 2026): the server functions.
// Dark until the realtorsvideo flag is on; an admin can use it while it is
// dark so the founder tests end to end first.
//
// Slice 1: read a listing from a link or pasted text into the fact sheet,
// and save the sheet once the agent has confirmed it.
// Slice 2: the script writer, for the admin bench only (/realtors-lab): write
// one script, rate it, read the ledger. Agents get scripts in a later slice,
// with filming and the finished video.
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
import { CAMERA_KEYS, LENGTHS, ROOM_KEYS, SHOOT_KEYS, STATUS_KEYS, TONE_KEYS, cameraAllowed, lengthAllowed, type Length, type SaleStatus, type VideoTone } from './realtors/video/shoots'
import type { Script, ScriptAsk } from './realtors/video/script'
import type { ScriptRun } from './realtors/video/script.server'
import { SAMPLE_DETAILS, SAMPLE_FACTS, SAMPLE_HOST, SAMPLE_LINK, SAMPLE_TIER, isSampleUrl } from './realtors/video/sample'

async function requireAdmin(context: unknown): Promise<void> {
  const c = context as { supabase: any; userId: string }
  const { data } = await c.supabase.rpc('has_role', { _user_id: c.userId, _role: 'admin' })
  if (!data) throw new Error('Forbidden')
}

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

/** The fact sheet as an AI model reads it from the listing, checked against
 *  the listing's own words and numbers (realtors/video/ai-read.ts). `note`
 *  goes on the read's event: whether the model answered, how long it took,
 *  which boxes it filled and which values were dropped. */
async function readWithAi(r: { how: string; text?: string; record?: string; listing: { description: string } }, own: string, ruled: Facts, ruledDetails: string[], may: boolean): Promise<{ facts: Facts; details: string[]; note: Record<string, unknown> }> {
  if (!may) return { facts: ruled, details: ruledDetails, note: { ai: false, ai_why: 'allowance' } }
  try {
    const { aiReadSheet } = await import('./realtors/video/ai-read.server')
    const page = r.how === 'text' ? own : [r.listing.description, r.text ?? ''].join('\n')
    const a = await aiReadSheet({ record: r.record ?? '', page, own, fallback: ruled, fallbackDetails: ruledDetails })
    return { facts: a.facts, details: a.details.slice(0, 10), note: { ai: a.ai, ai_model: a.model, ai_ms: a.ms, ai_version: a.version, ai_filled: a.filled.length, ai_dropped: a.dropped.slice(0, 6).join(' | ').slice(0, 300), ...(a.error ? { ai_why: a.error } : {}) } }
  } catch (e) {
    return { facts: ruled, details: ruledDetails, note: { ai: false, ai_why: (e instanceof Error ? e.message : 'failed').slice(0, 120) } }
  }
}

export type ListingSheet = {
  source: 'link' | 'pasted'
  url: string | null
  /** the site the listing was read from, for "Read from …" */
  host: string | null
  /** the site the agent's link is on, when it refused and the same listing was read from another site */
  instead_of?: string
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
    // the sample listing ("No listing handy? Try a sample"): its sheet is
    // already here, so nothing is fetched and no read is counted
    if (!pasted && isSampleUrl(data.url)) {
      await track(admin, who, 'realtor_listing_read', { via: 'link', host: SAMPLE_HOST, found: true, how: 'sample', sample: true, facts: filled(SAMPLE_FACTS), details: SAMPLE_DETAILS.length, status: 'listed', filmable: true })
      return { ok: true, source: 'link', url: SAMPLE_LINK, host: SAMPLE_HOST, facts: { ...SAMPLE_FACTS }, details: [...SAMPLE_DETAILS], status: 'listed', filmable: true }
    }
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
    // An AI model reads the listing and fills the sheet (Dec 14 2026). The
    // rule-based sheet is what it is checked against and what stands when the
    // model does not answer. Pasted text is not a counted read, so its AI
    // reads have their own daily allowance; past it the rules read alone.
    const ruled = factsFromListing(r.listing, r.how === 'text' ? '' : r.text ?? '', own)
    const ruledDetails = detailsFromText(own).map((d) => d.label)
    let mayAi = true
    if (source === 'pasted') {
      const { today } = await import('./bits/tier.server')
      mayAi = (await takeRead(admin, { subject: `${who.subject}#ai`, userId: who.userId }, 'pasted', today().day, null).catch(() => 'error')) === 'ok'
    }
    const read = await readWithAi(r, own, ruled, ruledDetails, mayAi)
    const { facts, details } = read
    const { status, filmable } = statusFromListing(r.listing)
    const from = r.instead_of ? 'zillow.com' : host
    await track(admin, who, 'realtor_listing_read', { via: source, host, found: true, how: r.how, facts: filled(facts), details: details.length, status, filmable, ...read.note, ...(r.instead_of ? { read_from: from, instead_of: r.instead_of } : {}) })
    return { ok: true, source, url, host: from, facts, details, status, filmable, ...(r.instead_of ? { instead_of: r.instead_of } : {}) }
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
    return saveListingFor(admin, userId, data.listing)
  })

/** The save itself, for an account already checked (also used when a guest's
 *  "Shoot now" video is claimed at sign-in). */
async function saveListingFor(admin: any, userId: string, l: z.infer<typeof SheetIn>): Promise<SaveListingResult> {
  // the sample listing keeps its own facts, whatever was typed over them:
  // a try is a try of that home, never a free video of another
  const sample = l.source === 'link' && isSampleUrl(l.url)
  const facts = sample ? { ...SAMPLE_FACTS } : cleanFacts(l.facts)
  if (facts.address.length < 3) return { ok: false, reason: 'no_address' }
  const url = sample ? SAMPLE_LINK : l.source === 'link' ? safeListingUrl(l.url ?? '') : null
  const now = new Date().toISOString()
  const row = {
    // where it was read from: the site's name for a link, else 'pasted' or 'typed'
    user_id: userId, source: url ? new URL(url).hostname.replace(/^www\./, '') : l.source === 'pasted' ? 'pasted' : 'typed', url, facts,
    details: sample ? [...SAMPLE_DETAILS] : cleanChips(l.details, DETAILS_MAX), must_say: cleanChips(l.must_say, SAY_MAX), never_say: cleanChips(l.never_say, SAY_MAX),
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
  await track(admin, { subject: 'user:' + userId, userId }, 'realtor_listing_saved', { source: row.source, sample, again: !!id, facts: filled(facts), details: row.details.length, must_say: row.must_say.length, never_say: row.never_say.length, status: row.status })
  return { ok: true, listing: asSaved(saved) }
}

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

/* ───────────────────────── the script writer (slice 2) ─────────────────────────
   Admin only for now: the lab writes real scripts with the real writer (two
   models, the checks, the fact reading) so the founder can rate them before
   any agent sees one. Nothing here is counted against anyone. */
const SheetForScript = z.object({ facts: z.record(z.string(), z.string().max(400)), details: Chips(DETAILS_MAX), must_say: Chips(SAY_MAX), never_say: Chips(SAY_MAX) })
const AskIn = z.object({
  shoot: z.enum(SHOOT_KEYS), tone: z.enum(TONE_KEYS), length: z.number().refine((n) => (LENGTHS as readonly number[]).includes(n)),
  camera: z.enum(CAMERA_KEYS), rooms: z.array(z.enum(ROOM_KEYS)).max(ROOM_KEYS.length), story: z.string().max(600), open_house: z.string().max(160),
})
const ScriptIn = z.object({ shots: z.array(z.object({ room: z.string().max(60), move: z.string().max(240), seconds: z.number(), line: z.string().max(400), text: z.string().max(200), how: z.string().max(120).optional() })).min(1).max(ROOM_KEYS.length + 1) })

export type LabScriptResult =
  | { ok: true; eval_id: string | null; prompt_version: string; script: Script; run: ScriptRun }
  | { ok: false; reason: 'crisis' | 'bad_length' | 'bad_camera' }
  | { ok: false; reason: 'chips'; chips: { chip: string; word: string }[] }
  | { ok: false; reason: 'failed'; run: ScriptRun }

/** Admin only: write one script (one video, one tone) with nothing hidden.
 *  `others` are the scripts already written for this listing and video in
 *  other tones: the new one may not be the same script in other words. */
export const labWriteScript = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sheet: SheetForScript, ask: AskIn, others: z.array(z.object({ tone: z.enum(TONE_KEYS), script: ScriptIn })).max(2).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<LabScriptResult> => {
    await requireAdmin(context)
    if (!lengthAllowed(data.ask.shoot, data.ask.length)) return { ok: false, reason: 'bad_length' }
    // the rundown is read aloud: "no voice" is not offered for it
    if (!cameraAllowed(data.ask.shoot, data.ask.camera)) return { ok: false, reason: 'bad_camera' }
    const sheet = { facts: cleanFacts(data.sheet.facts), details: cleanChips(data.sheet.details, DETAILS_MAX), must_say: cleanChips(data.sheet.must_say, SAY_MAX), never_say: cleanChips(data.sheet.never_say, SAY_MAX) }
    const ask: ScriptAsk = { ...data.ask, length: data.ask.length as Length }
    const { writeScript } = await import('./realtors/video/script.server')
    const { SCRIPT_PROMPT_VERSION } = await import('./realtors/video/prompts.server')
    const r = await writeScript(sheet, ask, (data.others ?? []).filter((o) => o.tone !== ask.tone))
    if (!r.ok) return r
    let evalId: string | null = null
    try {
      const admin = await adminDb()
      const { data: row } = await admin.from('realtor_script_evals').insert({ sheet, ask, result: r.run, shoot: ask.shoot, tone: ask.tone, prompt_version: SCRIPT_PROMPT_VERSION }).select('id').single()
      evalId = row?.id ?? null
    } catch (e) {
      console.warn('[realtors-lab] eval not stored (table missing?)', e instanceof Error ? e.message : e)
    }
    return { ok: true, eval_id: evalId, prompt_version: SCRIPT_PROMPT_VERSION, script: r.script, run: r.run }
  })

/** Admin only: pick / cut / rewrite on one lab script. */
export const rateLabScript = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ eval_id: z.string().uuid(), rating: z.enum(['pick', 'cut', 'rewrite']), notes: z.string().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    await requireAdmin(context)
    const admin = await adminDb()
    const { error } = await admin.from('realtor_script_evals').update({ rating: data.rating, notes: data.notes ?? null }).eq('id', data.eval_id)
    return { ok: !error }
  })

type Tally = { pick: number; cut: number; rewrite: number }
export type LabScriptLedger = { total: number; unrated: number; by_tone: Record<VideoTone, Tally>; by_version: Record<string, Tally> } & Tally

/** Admin only: the lab's ledger, by tone and by prompt version. */
export const labScriptEvals = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({}).parse(d ?? {}))
  .handler(async ({ context }): Promise<LabScriptLedger> => {
    await requireAdmin(context)
    const admin = await adminDb()
    const { data } = await admin.from('realtor_script_evals').select('rating, tone, prompt_version')
    const rows: { rating: string | null; tone: string; prompt_version: string }[] = data ?? []
    const zero = (): Tally => ({ pick: 0, cut: 0, rewrite: 0 })
    const out: LabScriptLedger = { total: rows.length, unrated: 0, ...zero(), by_tone: { funny: zero(), trust: zero(), luxury: zero() }, by_version: {} }
    for (const r of rows) {
      const rating = r.rating === 'pick' || r.rating === 'cut' || r.rating === 'rewrite' ? r.rating : null
      if (!rating) { out.unrated++; continue }
      out[rating]++
      if (r.tone in out.by_tone) out.by_tone[r.tone as VideoTone][rating]++
      ;(out.by_version[r.prompt_version] ??= zero())[rating]++
    }
    return out
  })

/* ───────────────────────── the phone flow (slice 4, Dec 5 2026) ─────────────────────────
   Signed-in agents with a saved listing: set the listing's status, get a
   script for one video in one tone, make each line theirs ("Funnier", edit,
   lock), film it and keep the finished video. The Guard reads the agent's own
   words before anything else (a crisis never sees a script or a paywall);
   then the plan's allowance; then the two writers, the checks and the fact
   reading. A script is free to write; a finished video is what the plan
   counts, in the same count as a small-business video (Candy, Dec 5 2026).
   What is stored: the agent's words about the house as typed, the script and
   the lines they changed, and their own end-card details. */
import type { ScriptShot } from './realtors/video/script'
import { AGENT_FIELDS, SCRIPTS_A_DAY, TOUCHES_A_DAY, cardAllowed, cleanAgent, cleanEdits, cleanLocks, hasCard, mayFilm, scriptAllowance, videoTitle, withEdits, type AgentCard, type LineEdits, type RealtorUsage } from './realtors/video/plan'

type Agent = { admin: any; userId: string; isAdmin: boolean }

/** The signed-in agent this call is for, or why there is none: not signed in
 *  with a real account, or the product is still dark for them. */
async function agentOf(context: unknown): Promise<Agent | 'sign_in' | 'off'> {
  if (isAnon(context)) return 'sign_in'
  const { userId } = context as { userId: string }
  const admin = await adminDb()
  let isAdmin = false
  try { const { data, error } = await admin.rpc('has_role', { _user_id: userId, _role: 'admin' }); isAdmin = !error && !!data } catch { /* a role that cannot be read is not an admin */ }
  if (!isAdmin) {
    const { readFlags } = await import('./flags')
    if (!readFlags().realtorsvideo) return 'off'
  }
  return { admin, userId, isAdmin }
}

const me = (a: Agent): Reader => ({ subject: 'user:' + a.userId, userId: a.userId })

/** Where the plan stands. Throws when a count cannot be read: the caller
 *  refuses rather than guess. The founder tests on the live site all day, so
 *  an admin account is never stopped by the video limit or the scripts-a-day
 *  number; everything is still counted. */
async function usageFor(a: Agent): Promise<RealtorUsage> {
  const { kitTier, today } = await import('./bits/tier.server')
  const { limitFor } = await import('./entitlements')
  const { videosUsed } = await import('./shops/usage.server')
  const { VIDEO_COUNT_KIND } = await import('./realtors/video/shoots')
  const tier = await kitTier(a.admin, a.userId)
  const v = limitFor(VIDEO_COUNT_KIND, tier)
  const [used, scripts] = await Promise.all([
    videosUsed(a.admin, a.userId, tier),
    a.admin.from('realtor_scripts').select('id', { count: 'exact', head: true }).eq('user_id', a.userId).eq('day', today().day),
  ])
  if (scripts.error) throw new Error(scripts.error.message)
  return {
    tier,
    videos: { used, cap: a.isAdmin ? null : v.cap, period: v.period === 'ever' ? 'ever' : 'day' },
    scripts_today: scripts.count ?? 0,
    scripts_cap: a.isAdmin ? 500 : tier === 'guest' ? 0 : SCRIPTS_A_DAY[tier],
  }
}

/** One script as the agent has it: the shots as written, the lines they
 *  changed and the shots they locked. */
export type MyScript = {
  id: string
  listing_id: string
  shoot: ScriptAsk['shoot']
  tone: VideoTone
  length: Length
  camera: ScriptAsk['camera']
  rooms: string[]
  story: string
  shots: ScriptShot[]
  lines: LineEdits
  locks: number[]
  day: string
  created_at: string
}

const SCRIPT_COLS = 'id, listing_id, shoot, tone, length, camera, rooms, story, shots, lines, locks, day, created_at'

function asScript(r: any): MyScript {
  const shots: ScriptShot[] = Array.isArray(r.shots) ? r.shots : []
  return {
    id: r.id, listing_id: r.listing_id, shoot: r.shoot, tone: r.tone, length: r.length, camera: r.camera,
    rooms: Array.isArray(r.rooms) ? r.rooms.filter((x: unknown) => typeof x === 'string') : [], story: typeof r.story === 'string' ? r.story : '',
    shots, lines: cleanEdits(r.lines, shots.length), locks: cleanLocks(r.locks, shots.length), day: r.day, created_at: r.created_at,
  }
}

async function listingOf(a: Agent, id: string): Promise<SavedListing | null> {
  const { data } = await a.admin.from('realtor_listings').select('*').eq('id', id).eq('user_id', a.userId).maybeSingle()
  return data ? asSaved(data) : null
}

async function scriptOf(a: Agent, id: string): Promise<MyScript | null> {
  const { data } = await a.admin.from('realtor_scripts').select(SCRIPT_COLS).eq('id', id).eq('user_id', a.userId).maybeSingle()
  return data ? asScript(data) : null
}

const sheetOf = (l: SavedListing) => ({ facts: l.facts, details: l.details, must_say: l.must_say, never_say: l.never_say })
const askOf = (s: MyScript): ScriptAsk => ({ shoot: s.shoot, tone: s.tone, length: s.length, camera: s.camera, rooms: s.rooms, story: s.story, open_house: '' })

async function cardOf(a: Agent): Promise<AgentCard | null> {
  const { data, error } = await a.admin.from('realtor_agents').select('name, brokerage, license, phone, cta, photo').eq('user_id', a.userId).maybeSingle()
  if (error || !data) return null
  const card = cleanAgent(data)
  return hasCard(card) ? card : null
}

export type RealtorHome = {
  /** false while the product is dark for this person */
  open: boolean
  listing: SavedListing | null
  script: MyScript | null
  usage: RealtorUsage | null
  /** the agent's end-card details, once given */
  agent: AgentCard | null
  /** this account may have the paid end card (a paying plan; the founder's account, to test it) */
  paid: boolean
  admin: boolean
}

/** Everything a returning agent's screen needs in one read: their listing
 *  (the one asked for, else the last one), the script they were on, where
 *  the plan stands, and their end-card details. */
export const getMyRealtorHome = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ listing_id: z.string().uuid().optional(), script_id: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<RealtorHome> => {
    const none: RealtorHome = { open: false, listing: null, script: null, usage: null, agent: null, paid: false, admin: false }
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return none
    let listing = data.listing_id ? await listingOf(a, data.listing_id) : null
    if (!listing) {
      const { data: row } = await a.admin.from('realtor_listings').select('*').eq('user_id', a.userId).order('updated_at', { ascending: false }).limit(1).maybeSingle()
      listing = row ? asSaved(row) : null
    }
    let script = data.script_id ? await scriptOf(a, data.script_id) : null
    if (script && script.listing_id !== listing?.id) script = null
    const [usage, agent] = await Promise.all([usageFor(a).catch(() => null), cardOf(a)])
    return { open: true, listing, script, usage, agent, paid: a.isAdmin || (!!usage && cardAllowed(usage.tier)), admin: a.isAdmin }
  })

export type SetStatusResult = { ok: true; listing: SavedListing } | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'failed' }

/** "What's the listing's status?" The agent's answer, and for an open house
 *  the day and time in their own words (kept on the fact sheet, so every
 *  video for this listing can say it and none can say another). */
export const setMyListingStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ listing_id: z.string().uuid(), status: z.enum(STATUS_KEYS).optional(), open_house: z.string().max(160).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<SetStatusResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const had = await listingOf(a, data.listing_id)
    if (!had) return { ok: false, reason: 'not_found' }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (data.status) patch['status'] = data.status
    if (data.open_house !== undefined) patch['facts'] = cleanFacts({ ...had.facts, open_house: data.open_house })
    const { data: row, error } = await a.admin.from('realtor_listings').update(patch).eq('id', had.id).eq('user_id', a.userId).select('*').maybeSingle()
    if (error || !row) return { ok: false, reason: 'failed' }
    await track(a.admin, me(a), 'realtor_status_set', { status: data.status ?? had.status, changed: !!data.status && data.status !== had.status, open_house: data.open_house === undefined ? null : !!data.open_house.trim() })
    return { ok: true, listing: asSaved(row) }
  })

const PickIn = z.object({
  listing_id: z.string().uuid(),
  shoot: z.enum(SHOOT_KEYS), tone: z.enum(TONE_KEYS), length: z.number().refine((n) => (LENGTHS as readonly number[]).includes(n)),
  camera: z.enum(CAMERA_KEYS), rooms: z.array(z.enum(ROOM_KEYS)).max(ROOM_KEYS.length), story: z.string().max(600),
  /** "Write it again": the script this one replaces; its locked shots stay */
  again: z.string().uuid().optional(),
})

export type WriteMyScriptResult =
  | { ok: true; script: MyScript; usage: RealtorUsage }
  | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'bad_pick' | 'crisis' | 'not_set_up' | 'failed' }
  | { ok: false; reason: 'chips'; chips: { chip: string; word: string }[] }
  | { ok: false; reason: 'limited' | 'enough_today'; usage: RealtorUsage }

/** Write my script for one video of one listing, in one tone. Free to ask
 *  for within the day's fair-use number; the plan counts the finished video. */
export const writeMyScript = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PickIn.parse(d))
  .handler(async ({ data, context }): Promise<WriteMyScriptResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const listing = await listingOf(a, data.listing_id)
    if (!listing) return { ok: false, reason: 'not_found' }
    if (!lengthAllowed(data.shoot, data.length) || !cameraAllowed(data.shoot, data.camera)) return { ok: false, reason: 'bad_pick' }
    const { guardStory, keepStory, writeScriptLab } = await import('./realtors/video/script.server')
    const { chipProblems } = await import('./realtors/video/script')
    // the Guard overrides everything: no paywall, no script
    const guard = await guardStory(`${data.story} ${listing.facts.open_house}`)
    if (guard.crisis) {
      await track(a.admin, me(a), 'realtor_guard_blocked', { category: guard.category })
      return { ok: false, reason: 'crisis' }
    }
    let usage: RealtorUsage
    try { usage = await usageFor(a) } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[realtors-video] usage read failed', msg)
      return { ok: false, reason: missingTable({ message: msg }) ? 'not_set_up' : 'failed' }
    }
    // a try on the sample listing is not a video on the plan: only fair use holds
    const sample = isSampleUrl(listing.url)
    const allow = scriptAllowance(sample ? { ...usage, videos: { ...usage.videos, cap: null } } : usage)
    if (!allow.ok) {
      await track(a.admin, me(a), 'realtor_limit_reached', { at: 'script', reason: allow.reason, tier: usage.tier, videos_used: usage.videos.used })
      return { ok: false, reason: allow.reason, usage }
    }
    const sheet = sheetOf(listing)
    const chips = chipProblems(sheet)
    if (chips.length) return { ok: false, reason: 'chips', chips }
    const ask: ScriptAsk = { shoot: data.shoot, tone: data.tone, length: data.length as Length, camera: data.camera, rooms: data.rooms, story: keepStory(data.story), open_house: '' }
    // the same video already written in another tone: this one may not be it in other words
    const { data: sibs } = await a.admin.from('realtor_scripts').select(SCRIPT_COLS).eq('user_id', a.userId).eq('listing_id', listing.id).eq('shoot', ask.shoot).eq('length', ask.length).neq('tone', ask.tone).order('created_at', { ascending: false }).limit(6)
    const others: { tone: VideoTone; script: Script }[] = []
    for (const r of (sibs ?? []).map(asScript)) if (!others.some((o) => o.tone === r.tone)) others.push({ tone: r.tone, script: withEdits({ shots: r.shots }, r.lines) })
    // "Write it again": the locked shots stay, and the writer is told what it wrote last time
    let again: { keep: Record<number, ScriptShot>; last: Script | null } | null = null
    let locks: number[] = []
    if (data.again) {
      const prev = await scriptOf(a, data.again)
      if (prev && prev.listing_id === listing.id && prev.shoot === ask.shoot && prev.tone === ask.tone && prev.length === ask.length && prev.camera === ask.camera && prev.rooms.join() === [...ask.rooms].join()) {
        const last = withEdits({ shots: prev.shots }, prev.lines)
        again = { keep: Object.fromEntries(prev.locks.map((i) => [i, last.shots[i]!])), last }
        locks = prev.locks
      }
    }
    const run = await writeScriptLab(sheet, ask, others.slice(0, 2), undefined, again)
    const { SCRIPT_PROMPT_VERSION } = await import('./realtors/video/prompts.server')
    const about = { shoot: ask.shoot, tone: ask.tone, length: ask.length, camera: ask.camera, rooms: ask.shoot === 'tour' ? ask.rooms.length : null, has_story: !!ask.story, again: !!again, locked: locks.length, ms: run.ms, standard: run.standard, judge: run.judge, tier: usage.tier, sample, version: SCRIPT_PROMPT_VERSION, drafts: run.candidates.map((c) => `${c.model}:${c.checks.length ? 'broke ' + c.checks.length : 'clean'}`).join(', ').slice(0, 200), lost: run.lost.join('; ').slice(0, 200) }
    if (run.winner < 0) { const { brokenRules } = await import('./realtors/video/script.server'); await track(a.admin, me(a), 'realtor_script_failed', { ...about, broke: brokenRules(run) }); return { ok: false, reason: 'failed' } }
    const { today } = await import('./bits/tier.server')
    const { data: row, error } = await a.admin.from('realtor_scripts').insert({
      user_id: a.userId, listing_id: listing.id, shoot: ask.shoot, tone: ask.tone, length: ask.length, camera: ask.camera, rooms: ask.rooms, story: ask.story,
      shots: run.candidates[run.winner]!.script.shots, lines: {}, locks, prompt_version: SCRIPT_PROMPT_VERSION, tier: usage.tier, day: today().day,
    }).select(SCRIPT_COLS).single()
    if (error || !row) {
      console.error('[realtors-video] script insert failed', error?.message)
      return { ok: false, reason: missingTable(error) || /check constraint/i.test(error?.message ?? '') ? 'not_set_up' : 'failed' }
    }
    await track(a.admin, me(a), 'realtor_script_written', { script_id: row.id, model: run.candidates[run.winner]!.model, ...about })
    return { ok: true, script: asScript(row), usage: { ...usage, scripts_today: usage.scripts_today + 1 } }
  })

export type KeepLineResult = { ok: true; script: MyScript } | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'locked' | 'failed' } | { ok: false; reason: 'rule'; rule: string }

/** Keep a line the agent edited, or a "funnier" version they chose. The
 *  agent's own words stand (their numbers, their days); the length of the
 *  shot, fair housing and their own never-say list still hold. */
export const keepMyScriptLine = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ script_id: z.string().uuid(), shot: z.number().int().min(0).max(ROOM_KEYS.length), line: z.string().trim().max(600).optional(), text: z.string().trim().max(200).optional(), how: z.enum(['edit', 'funnier']) }).parse(d))
  .handler(async ({ data, context }): Promise<KeepLineResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const script = await scriptOf(a, data.script_id)
    const listing = script ? await listingOf(a, script.listing_id) : null
    const was = script ? withEdits({ shots: script.shots }, script.lines).shots[data.shot] : undefined
    if (!script || !listing || !was) return { ok: false, reason: 'not_found' }
    if (script.locks.includes(data.shot)) return { ok: false, reason: 'locked' }
    // with "no voice" nobody speaks: the words on screen are the line
    const line = script.camera === 'text' ? '' : data.line ?? was.line
    const text = data.text ?? was.text
    if ((script.camera !== 'text' && !line) || !text) return { ok: false, reason: 'rule', rule: 'a shot needs its words' }
    const { checkShot } = await import('./realtors/video/script')
    const broke = checkShot({ ...was, line, text }, data.shot, sheetOf(listing), askOf(script), data.how === 'edit' ? 'agent' : 'writer')
    if (broke.length) return { ok: false, reason: 'rule', rule: broke[0]!.rule }
    const lines: LineEdits = { ...script.lines, [String(data.shot)]: { ...(line !== script.shots[data.shot]!.line ? { line } : {}), ...(text !== script.shots[data.shot]!.text ? { text } : {}) } }
    if (!lines[String(data.shot)]!.line && !lines[String(data.shot)]!.text) delete lines[String(data.shot)]
    const { data: row, error } = await a.admin.from('realtor_scripts').update({ lines, updated_at: new Date().toISOString() }).eq('id', script.id).eq('user_id', a.userId).select(SCRIPT_COLS).single()
    if (error || !row) return { ok: false, reason: 'failed' }
    await track(a.admin, me(a), data.how === 'edit' ? 'realtor_line_edited' : 'realtor_line_funnier_kept', { script_id: script.id, shot: data.shot + 1, tone: script.tone, shoot: script.shoot })
    return { ok: true, script: asScript(row) }
  })

export type TouchLineResult = { ok: true; options: string[] } | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'locked' | 'failed' | 'enough_today' }

/** "Funnier" on one shot (in Trustworthy and Luxury: the same line another
 *  way): up to three other versions, each checked like a written line. */
export const touchMyScriptLine = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ script_id: z.string().uuid(), shot: z.number().int().min(0).max(ROOM_KEYS.length), tried: z.array(z.string().max(600)).max(12) }).parse(d))
  .handler(async ({ data, context }): Promise<TouchLineResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const script = await scriptOf(a, data.script_id)
    const listing = script ? await listingOf(a, script.listing_id) : null
    if (!script || !listing || !script.shots[data.shot]) return { ok: false, reason: 'not_found' }
    if (script.locks.includes(data.shot)) return { ok: false, reason: 'locked' }
    const { count } = await a.admin.from('events').select('id', { count: 'exact', head: true }).eq('user_id', a.userId).eq('name', 'realtor_line_funnier').gte('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())
    if (!a.isAdmin && (count ?? 0) >= TOUCHES_A_DAY) return { ok: false, reason: 'enough_today' }
    const { touchLine } = await import('./realtors/video/script.server')
    const options = await touchLine(sheetOf(listing), askOf(script), withEdits({ shots: script.shots }, script.lines), data.shot, data.tried)
    await track(a.admin, me(a), 'realtor_line_funnier', { script_id: script.id, shot: data.shot + 1, tone: script.tone, shoot: script.shoot, got: options?.length ?? 0 })
    return options ? { ok: true, options } : { ok: false, reason: 'failed' }
  })

/** Lock a shot, or unlock it. A locked shot is not edited or rewritten, and
 *  "Write it again" keeps it word for word. */
export const lockMyScriptLine = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ script_id: z.string().uuid(), shot: z.number().int().min(0).max(ROOM_KEYS.length), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; script: MyScript } | { ok: false }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false }
    const script = await scriptOf(a, data.script_id)
    if (!script || !script.shots[data.shot]) return { ok: false }
    const locks = cleanLocks(data.on ? [...script.locks, data.shot] : script.locks.filter((i) => i !== data.shot), script.shots.length)
    const { data: row, error } = await a.admin.from('realtor_scripts').update({ locks, updated_at: new Date().toISOString() }).eq('id', script.id).eq('user_id', a.userId).select(SCRIPT_COLS).single()
    if (error || !row) return { ok: false }
    await track(a.admin, me(a), 'realtor_line_locked', { script_id: script.id, shot: data.shot + 1, on: data.on })
    return { ok: true, script: asScript(row) }
  })

/* ───────────────────────── the video (slice 4) ─────────────────────────
   The video is made on the agent's phone from the shots they filmed. Making
   one is recorded here: it is what the plan counts, in the same table and
   the same count as a small-business video. The finished file goes from the
   phone straight to the private bucket and is kept 30 days in My creations;
   the nightly job that deletes small-business videos deletes these too. */
const VIDEO_COLS = 'id, title, day, delete_on, saved, created_at'

async function videoToday(a: Agent, scriptId: string, day: string): Promise<{ id: string } | null> {
  const { data } = await a.admin.from('shop_videos').select('id').eq('user_id', a.userId).eq('script_id', scriptId).eq('day', day).order('created_at', { ascending: true }).limit(1).maybeSingle()
  return (data as { id: string } | null) ?? null
}

export type ReadyToFilmResult =
  | { ok: true; usage: RealtorUsage; made_today: boolean }
  | { ok: false; reason: 'limited'; usage: RealtorUsage }
  | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'not_set_up' | 'failed' }

/** "Film it": may this script become a video now? Asked before the camera
 *  opens, so nobody films a video the plan will not keep. */
export const readyToFilm = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ script_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ReadyToFilmResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const script = await scriptOf(a, data.script_id)
    if (!script) return { ok: false, reason: 'not_found' }
    try {
      const { today } = await import('./bits/tier.server')
      const [usage, had, listing] = await Promise.all([usageFor(a), videoToday(a, script.id, today().day), listingOf(a, script.listing_id)])
      // a try on the sample listing is filmed whatever the plan has left
      if (!isSampleUrl(listing?.url) && !mayFilm(usage, !!had)) {
        await track(a.admin, me(a), 'realtor_limit_reached', { at: 'film', reason: 'limited', tier: usage.tier, videos_used: usage.videos.used })
        return { ok: false, reason: 'limited', usage }
      }
      return { ok: true, usage, made_today: !!had }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[realtors-video] ready-to-film failed', msg)
      return { ok: false, reason: missingTable({ message: msg }) ? 'not_set_up' : 'failed' }
    }
  })

export type RecordRealtorVideoResult = { ok: true; video_id: string; again: boolean; usage: RealtorUsage | null } | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'limited' | 'not_set_up' | 'failed' }

/** A video was made from this script. Counts one video on the agent's plan.
 *  Making the same script's video again the same day (a re-film, another
 *  text style) is the same video and is not counted twice. */
export const recordMyRealtorVideo = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ script_id: z.string().uuid(), seconds: z.number().min(0).max(180), ext: z.enum(['mp4', 'webm']), audio: z.boolean(), facing: z.enum(['front', 'back']), style: z.string().max(30), shots: z.number().int().min(1).max(ROOM_KEYS.length + 1), card: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<RecordRealtorVideoResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const script = await scriptOf(a, data.script_id)
    const listing = script ? await listingOf(a, script.listing_id) : null
    if (!script || !listing) return { ok: false, reason: 'not_found' }
    const { today } = await import('./bits/tier.server')
    const { deleteDay } = await import('./shops/shop')
    const day = today().day
    const had = await videoToday(a, script.id, day)
    let id = had?.id ?? null
    if (!id) {
      let usage: RealtorUsage
      try { usage = await usageFor(a) } catch { return { ok: false, reason: 'failed' } }
      // a try on the sample listing: stored with the tier the plan's count leaves out
      const sample = isSampleUrl(listing.url)
      if (!sample && !mayFilm(usage, false)) return { ok: false, reason: 'limited' }
      const ins = await a.admin.from('shop_videos').insert({ user_id: a.userId, shop_id: null, product: 'realtors', listing_id: listing.id, script_id: script.id, title: videoTitle(listing.facts.address, script.shoot), day, delete_on: deleteDay(day), tier: sample ? SAMPLE_TIER : usage.tier }).select('id').single()
      if (ins.error || !ins.data) {
        console.error('[realtors-video] video insert failed', ins.error?.message)
        return { ok: false, reason: missingTable(ins.error) || /null value|violates/i.test(ins.error?.message ?? '') ? 'not_set_up' : 'failed' }
      }
      id = (ins.data as { id: string }).id
    }
    await track(a.admin, me(a), 'realtor_video_made', { script_id: script.id, video_id: id, again: !!had, sample: isSampleUrl(listing.url), shoot: script.shoot, tone: script.tone, length: script.length, camera: script.camera, shots: data.shots, seconds: data.seconds, ext: data.ext, audio: data.audio, facing: data.facing, style: data.style, card: data.card, edited: Object.keys(script.lines).length, locked: script.locks.length })
    return { ok: true, video_id: id, again: !!had, usage: await usageFor(a).catch(() => null) }
  })

async function myVideo(a: Agent, id: string): Promise<{ id: string; storage_path: string | null } | null> {
  const { data } = await a.admin.from('shop_videos').select('id, storage_path').eq('id', id).eq('user_id', a.userId).is('deleted_at', null).maybeSingle()
  return (data as { id: string; storage_path: string | null } | null) ?? null
}

/** A one-time link the phone uploads the finished video to. Making the same
 *  video again (another text style) replaces the file. */
export const realtorVideoUploadLink = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ video_id: z.string().uuid(), ext: z.enum(['mp4', 'webm']) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; path: string; token: string } | { ok: false }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false }
    const row = await myVideo(a, data.video_id)
    if (!row) return { ok: false }
    const { VIDEO_BUCKET, videoPath } = await import('./shops/creations.server')
    const path = videoPath(a.userId, data.video_id, data.ext)
    if (row.storage_path && row.storage_path !== path) await a.admin.storage.from(VIDEO_BUCKET).remove([row.storage_path])
    const link = await a.admin.storage.from(VIDEO_BUCKET).createSignedUploadUrl(path, { upsert: true })
    if (link.error || !link.data) { console.error('[realtors-video] upload link failed', link.error?.message); return { ok: false } }
    return { ok: true, path, token: link.data.token }
  })

/** The upload finished: remember where the file is. */
export const realtorVideoStored = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ video_id: z.string().uuid(), ext: z.enum(['mp4', 'webm']), bytes: z.number().int().min(1).max(90_000_000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false }
    const { videoPath } = await import('./shops/creations.server')
    const { data: row, error } = await a.admin.from('shop_videos').update({ storage_path: videoPath(a.userId, data.video_id, data.ext) }).eq('id', data.video_id).eq('user_id', a.userId).is('deleted_at', null).select('id').maybeSingle()
    if (error || !row) return { ok: false }
    await track(a.admin, me(a), 'realtor_video_stored', { video_id: data.video_id, ext: data.ext, mb: Math.round(data.bytes / 104857.6) / 10 })
    return { ok: true }
  })

/** The agent saved the video to their phone, or shared it from the share
 *  sheet, or downloaded it again from My creations. */
export const markMyRealtorVideo = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ video_id: z.string().uuid(), how: z.string().max(20), from: z.enum(['ready', 'creations']) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false }
    const { data: row, error } = await a.admin.from('shop_videos').update({ saved: true }).eq('id', data.video_id).eq('user_id', a.userId).select('id').maybeSingle()
    if (error || !row) return { ok: false }
    await track(a.admin, me(a), 'realtor_video_saved', { video_id: data.video_id, how: data.how, from: data.from })
    return { ok: true }
  })

/** A video in My creations: `url` is a link to the agent's own file, good
 *  for an hour; null while it is still on its way up or was never stored. */
export type RealtorCreation = { id: string; title: string; day: string; saved: boolean; created_at: string; url: string | null; ext: 'mp4' | 'webm' | null; deletes: { text: string; soon: boolean } }

/** My creations: every video still kept, newest first (small-business videos
 *  on the same account included: it is one list), each with the day it will
 *  be deleted and an hour-long link to the agent's own file. */
export const getMyRealtorCreations = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({}).parse(d ?? {}))
  .handler(async ({ context }): Promise<{ ok: boolean; videos: RealtorCreation[] }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, videos: [] }
    const { today } = await import('./bits/tier.server')
    const { deleteLabel } = await import('./shops/shop')
    const { VIDEO_BUCKET } = await import('./shops/creations.server')
    const day = today().day
    const { data, error } = await a.admin.from('shop_videos').select(`${VIDEO_COLS}, storage_path`).eq('user_id', a.userId).is('deleted_at', null).gt('delete_on', day).order('created_at', { ascending: false }).limit(60)
    if (error) { console.error('[realtors-video] creations read failed', error.message); return { ok: false, videos: [] } }
    const rows = (data ?? []) as { id: string; title: string; day: string; saved: boolean; created_at: string; storage_path: string | null }[]
    const paths = rows.map((r) => r.storage_path).filter((p): p is string => !!p)
    const links = new Map<string, string>()
    if (paths.length) {
      const signed = await a.admin.storage.from(VIDEO_BUCKET).createSignedUrls(paths, 3600)
      for (const x of signed.data ?? []) if (x.path && x.signedUrl) links.set(x.path, x.signedUrl)
    }
    return { ok: true, videos: rows.map(({ storage_path, ...v }) => ({ ...v, url: storage_path ? links.get(storage_path) ?? null : null, ext: storage_path ? (storage_path.endsWith('.webm') ? 'webm' : 'mp4') : null, deletes: deleteLabel(v.day, day) })) }
  })

/** The agent deletes one of their videos now. The file goes; the row stays
 *  marked, so a video that was made still counts as made. */
export const deleteMyRealtorVideo = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ video_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false }
    const row = await myVideo(a, data.video_id)
    if (!row) return { ok: false }
    const { VIDEO_BUCKET } = await import('./shops/creations.server')
    if (row.storage_path) { const rm = await a.admin.storage.from(VIDEO_BUCKET).remove([row.storage_path]); if (rm.error) { console.error('[realtors-video] video delete failed', rm.error.message); return { ok: false } } }
    const up = await a.admin.from('shop_videos').update({ deleted_at: new Date().toISOString(), storage_path: null }).eq('id', data.video_id).eq('user_id', a.userId)
    if (up.error) return { ok: false }
    await track(a.admin, me(a), 'realtor_video_deleted', { video_id: data.video_id, by: 'agent' })
    return { ok: true }
  })

/* ───────────────────────── the agent's end card (slice 4) ─────────────────────────
   Paid plans only (the brief, section 6): the agent's name, brokerage,
   license number, phone, last line and headshot or logo, asked once after
   paying and shown at the end of every video they make from then on. */
const CardIn = z.object({
  ...Object.fromEntries(AGENT_FIELDS.map((f) => [f.key, z.string().max(f.max * 2)])) as Record<(typeof AGENT_FIELDS)[number]['key'], z.ZodString>,
  photo: z.string().max(220_000).nullable(),
})

export type SaveAgentResult = { ok: true; agent: AgentCard } | { ok: false; reason: 'off' | 'sign_in' | 'not_paid' | 'no_name' | 'not_set_up' | 'failed' }

export const saveMyAgentCard = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ card: CardIn }).parse(d))
  .handler(async ({ data, context }): Promise<SaveAgentResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const { kitTier } = await import('./bits/tier.server')
    if (!a.isAdmin && !cardAllowed(await kitTier(a.admin, a.userId))) return { ok: false, reason: 'not_paid' }
    const card = cleanAgent(data.card)
    if (!hasCard(card)) return { ok: false, reason: 'no_name' }
    const { error } = await a.admin.from('realtor_agents').upsert({ user_id: a.userId, ...card, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) { console.error('[realtors-video] agent card save failed', error.message); return { ok: false, reason: missingTable(error) ? 'not_set_up' : 'failed' } }
    await track(a.admin, me(a), 'realtor_agent_saved', { brokerage: !!card.brokerage, license: !!card.license, phone: !!card.phone, photo: !!card.photo, own_cta: card.cta !== '' })
    return { ok: true, agent: card }
  })

/* ───────────────────────── the listing board (slice 5, Dec 6 2026) ─────────────────────────
   The returning agent's first screen: their listing, the videos made for it,
   the scripts still waiting to be filmed, their other listings. And "Refresh
   facts": the link is read again and the sheet is handed back for the agent
   to check; nothing is saved until they confirm it. */
import type { MadeVideo as BoardVideo, WaitingScript } from './realtors/video/board'

export type BoardListing = { id: string; address: string; status: SaleStatus }
export type MyBoard = {
  ok: boolean
  /** the Pacific day, for "Made today" */
  today: string
  /** the videos made for this listing, newest first */
  made: BoardVideo[]
  /** scripts for this listing whose video has not been made, newest first, one a video */
  waiting: WaitingScript[]
  /** the agent's other listings, most recently used first */
  others: BoardListing[]
}

export const getMyBoard = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ listing_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<MyBoard> => {
    const { today } = await import('./bits/tier.server')
    const day = today().day
    const none: MyBoard = { ok: false, today: day, made: [], waiting: [], others: [] }
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return none
    const [scripts, videos, listings] = await Promise.all([
      a.admin.from('realtor_scripts').select('id, shoot, tone, day, created_at').eq('user_id', a.userId).eq('listing_id', data.listing_id).order('created_at', { ascending: false }).limit(200),
      a.admin.from('shop_videos').select('script_id, day, created_at').eq('user_id', a.userId).eq('listing_id', data.listing_id).order('created_at', { ascending: false }).limit(200),
      a.admin.from('realtor_listings').select('id, facts, status, updated_at').eq('user_id', a.userId).neq('id', data.listing_id).order('updated_at', { ascending: false }).limit(20),
    ])
    if (scripts.error || videos.error) { console.error('[realtors-video] board read failed', scripts.error?.message ?? videos.error?.message); return none }
    const byId = new Map<string, { id: string; shoot: ScriptAsk['shoot']; tone: VideoTone; day: string }>()
    for (const s of (scripts.data ?? []) as { id: string; shoot: ScriptAsk['shoot']; tone: VideoTone; day: string }[]) byId.set(s.id, s)
    const made: BoardVideo[] = []
    const filmed = new Set<string>()
    for (const v of (videos.data ?? []) as { script_id: string | null; day: string }[]) {
      const s = v.script_id ? byId.get(v.script_id) : undefined
      if (!s) continue
      filmed.add(s.id)
      made.push({ shoot: s.shoot, tone: s.tone, day: v.day })
    }
    const waiting: WaitingScript[] = []
    for (const s of byId.values()) if (!filmed.has(s.id) && !waiting.some((w) => w.shoot === s.shoot)) waiting.push({ id: s.id, shoot: s.shoot, tone: s.tone, day: s.day })
    const others: BoardListing[] = ((listings.data ?? []) as { id: string; facts: Record<string, unknown> | null; status: string }[])
      .map((l) => ({ id: l.id, address: cleanFacts(l.facts ?? {}).address, status: (STATUS_KEYS.includes(l.status as SaleStatus) ? l.status : 'listed') as SaleStatus }))
      .filter((l) => l.address)
    return { ok: true, today: day, made, waiting, others }
  })

export type RefreshListingResult =
  | { ok: true; host: string; facts: Facts; details: string[]; status: SaleStatus; filmable: boolean }
  | { ok: false; reason: 'off' | 'sign_in' | 'not_found' | 'no_link' | 'blocked' | 'slow_down' | 'not_set_up' | 'unavailable' }

/** "Refresh facts": read the listing's link again. Counts as a link read.
 *  Hands back what the page says now; the screen shows what changed and the
 *  agent confirms the sheet before anything is saved. */
export const refreshMyListing = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ listing_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<RefreshListingResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const listing = await listingOf(a, data.listing_id)
    if (!listing) return { ok: false, reason: 'not_found' }
    const url = listing.url ? safeListingUrl(listing.url) : null
    if (!url) return { ok: false, reason: 'no_link' }
    const host = new URL(url).hostname.replace(/^www\./, '')
    const may = await countRead(a.admin, me(a), host)
    if (may !== 'ok') return { ok: false, reason: may === 'limit' ? 'slow_down' : may === 'not_set_up' ? 'not_set_up' : 'unavailable' }
    const { readListingUrl } = await import('./realtors/read.server')
    const r = await readListingUrl(url)
    if (!r.ok) {
      await track(a.admin, me(a), 'realtor_listing_refreshed', { host, found: false, reason: r.reason })
      return { ok: false, reason: r.reason === 'blocked' ? 'blocked' : 'unavailable' }
    }
    const own = r.how === 'text' ? r.text ?? r.listing.description : r.listing.description
    const read = await readWithAi(r, own, factsFromListing(r.listing, r.how === 'text' ? '' : r.text ?? '', own), detailsFromText(own).map((d) => d.label), true)
    const { facts, details } = read
    const { status, filmable } = statusFromListing(r.listing)
    const { factChanges } = await import('./realtors/video/board')
    const changed = factChanges(listing.facts, facts)
    await a.admin.from('realtor_listings').update({ read_at: new Date().toISOString() }).eq('id', listing.id).eq('user_id', a.userId).then(() => {}, () => {})
    // which facts changed, never what they are
    await track(a.admin, me(a), 'realtor_listing_refreshed', { host, found: true, changed: changed.length, fields: changed.map((c) => c.key).join(','), price: changed.some((c) => c.key === 'price'), filmable })
    return { ok: true, host, facts, details, status, filmable }
  })

/* ───────── "Shoot now" before sign-up (Dec 16 2026) ─────────
   Candy: "after the shoot is done, sign in to download". A guest confirms
   the listing, taps "Yes. Shoot now", gets a script on the defaults and films
   it; signing in comes when they save the video. Nothing of a guest's is
   stored: the script goes to their browser signed, and comes back at sign-in.
   Each guest script is counted against the browser and its network, in the
   same table and at the same numbers as listing reads, under its own name. */
import { quickPick } from './realtors/video/quick'
import { checkQuick, quickPayload, signQuick } from './realtors/video/quick-sign'

const signKey = (): string => process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''

export type GuestQuickScript = { shoot: ScriptAsk['shoot']; tone: VideoTone; length: Length; camera: ScriptAsk['camera']; shots: ScriptShot[]; sig: string }
export type WriteGuestQuickResult =
  | { ok: true; script: GuestQuickScript }
  | { ok: false; reason: 'off' | 'unavailable' | 'no_address' | 'slow_down' | 'crisis' | 'not_set_up' | 'failed' }
  | { ok: false; reason: 'chips'; chips: { chip: string; word: string }[] }

/** Write the "Shoot now" script for a visitor who has not signed up: the
 *  first video of the listing's status, on the defaults, from the sheet they
 *  confirmed. Capped per browser and per network. */
export const writeGuestQuickScript = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ listing: SheetIn, anon_session_id: z.string().max(64).optional() }).parse(d))
  .handler(async ({ data }): Promise<WriteGuestQuickResult> => {
    const admin = await adminDb()
    const who = await reader(data.anon_session_id ?? null)
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, who?.userId ?? null))) return { ok: false, reason: 'off' }
    if (!who || !signKey()) return { ok: false, reason: 'unavailable' }
    const l = data.listing
    const sample = l.source === 'link' && isSampleUrl(l.url)
    const facts = sample ? { ...SAMPLE_FACTS } : cleanFacts(l.facts)
    if (facts.address.length < 3) return { ok: false, reason: 'no_address' }
    const sheet = { facts, details: sample ? [...SAMPLE_DETAILS] : cleanChips(l.details, DETAILS_MAX), must_say: cleanChips(l.must_say, SAY_MAX), never_say: cleanChips(l.never_say, SAY_MAX) }
    const { guardStory, writeScriptLab } = await import('./realtors/video/script.server')
    const { chipProblems } = await import('./realtors/video/script')
    // the Guard overrides everything
    const guard = await guardStory(facts.open_house)
    if (guard.crisis) { await track(admin, who, 'realtor_guard_blocked', { category: guard.category, guest: true }); return { ok: false, reason: 'crisis' } }
    const chips = chipProblems(sheet)
    if (chips.length) return { ok: false, reason: 'chips', chips }
    // counted before anything is written: a browser and its network each have a day's number
    const { today } = await import('./bits/tier.server')
    const { ipSubjectKey } = await import('./jokes/session.server')
    const net = who.userId ? null : ipSubjectKey()
    const may = await takeRead(admin, { subject: `${who.subject}#quick`, userId: who.userId }, 'quick', today().day, net ? `${net}#quick` : null)
    if (may !== 'ok') {
      if (may === 'limit') await track(admin, who, 'realtor_limit_reached', { at: 'guest_script', reason: 'slow_down' })
      return { ok: false, reason: may === 'limit' ? 'slow_down' : may === 'not_set_up' ? 'not_set_up' : 'failed' }
    }
    const pick = quickPick(l.status ?? 'listed')
    const ask: ScriptAsk = { shoot: pick.shoot, tone: pick.tone, length: pick.length, camera: pick.camera, rooms: [], story: '', open_house: '' }
    const run = await writeScriptLab(sheet, ask, [])
    const { SCRIPT_PROMPT_VERSION } = await import('./realtors/video/prompts.server')
    const about = { shoot: ask.shoot, tone: ask.tone, length: ask.length, camera: ask.camera, rooms: null, has_story: false, again: false, locked: 0, ms: run.ms, standard: run.standard, judge: run.judge, tier: 'guest', sample, guest: true, quick: true, version: SCRIPT_PROMPT_VERSION, drafts: run.candidates.map((c) => `${c.model}:${c.checks.length ? 'broke ' + c.checks.length : 'clean'}`).join(', ').slice(0, 200), lost: run.lost.join('; ').slice(0, 200) }
    if (run.winner < 0) { const { brokenRules } = await import('./realtors/video/script.server'); await track(admin, who, 'realtor_script_failed', { ...about, broke: brokenRules(run) }); return { ok: false, reason: 'failed' } }
    const shots = run.candidates[run.winner]!.script.shots
    const sig = await signQuick(quickPayload(facts.address, pick, shots), signKey())
    await track(admin, who, 'realtor_script_written', { model: run.candidates[run.winner]!.model, ...about })
    return { ok: true, script: { ...pick, shots, sig } }
  })

const ShotIn = z.object({ room: z.string().max(120), move: z.string().max(600), seconds: z.number().min(1).max(60), line: z.string().max(1200), text: z.string().max(400), how: z.string().max(300).optional() })
const QuickScriptIn = z.object({ shoot: z.enum(SHOOT_KEYS), tone: z.enum(TONE_KEYS), length: z.number().refine((n) => (LENGTHS as readonly number[]).includes(n)), camera: z.enum(CAMERA_KEYS), shots: z.array(ShotIn).min(1).max(ROOM_KEYS.length + 1), sig: z.string().max(80) })

export type ClaimQuickResult =
  | { ok: true; listing: SavedListing; script: MyScript; usage: RealtorUsage }
  | { ok: false; reason: 'limited'; usage: RealtorUsage }
  | { ok: false; reason: 'off' | 'sign_in' | 'no_address' | 'not_ours' | 'not_set_up' | 'failed' }

/** A guest who filmed a "Shoot now" video has signed in to save it: keep
 *  their listing and that script under the account. Only a script this
 *  server wrote and signed for this listing is taken. The plan is checked
 *  here, as "Film it" checks it for a signed-in agent. */
export const claimQuickScript = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    listing: SheetIn,
    script: QuickScriptIn,
  }).parse(d))
  .handler(async ({ data, context }): Promise<ClaimQuickResult> => {
    const a = await agentOf(context)
    if (a === 'sign_in' || a === 'off') return { ok: false, reason: a }
    const s = data.script
    const sample = data.listing.source === 'link' && isSampleUrl(data.listing.url)
    const address = sample ? SAMPLE_FACTS.address : cleanFacts(data.listing.facts).address
    const pick = { shoot: s.shoot, tone: s.tone, length: s.length as Length, camera: s.camera }
    if (!(await checkQuick(quickPayload(address, pick, s.shots), s.sig, signKey()))) return { ok: false, reason: 'not_ours' }
    // the plan first: a listing is not saved for a video the plan cannot keep
    let usage: RealtorUsage
    try { usage = await usageFor(a) } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      return { ok: false, reason: missingTable({ message: msg }) ? 'not_set_up' : 'failed' }
    }
    if (!sample && !mayFilm(usage, false)) {
      await track(a.admin, me(a), 'realtor_limit_reached', { at: 'claim', reason: 'limited', tier: usage.tier, videos_used: usage.videos.used })
      return { ok: false, reason: 'limited', usage }
    }
    const saved = await saveListingFor(a.admin, a.userId, { ...data.listing, id: undefined })
    if (!saved.ok) return { ok: false, reason: saved.reason === 'no_address' ? 'no_address' : saved.reason === 'not_set_up' ? 'not_set_up' : 'failed' }
    const { today } = await import('./bits/tier.server')
    const { SCRIPT_PROMPT_VERSION } = await import('./realtors/video/prompts.server')
    const { data: row, error } = await a.admin.from('realtor_scripts').insert({
      user_id: a.userId, listing_id: saved.listing.id, shoot: s.shoot, tone: s.tone, length: s.length, camera: s.camera, rooms: [], story: '',
      shots: s.shots, lines: {}, locks: [], prompt_version: SCRIPT_PROMPT_VERSION, tier: usage.tier, day: today().day,
    }).select(SCRIPT_COLS).single()
    if (error || !row) {
      console.error('[realtors-video] claimed script insert failed', error?.message)
      return { ok: false, reason: missingTable(error) ? 'not_set_up' : 'failed' }
    }
    await track(a.admin, me(a), 'realtor_quick_claimed', { script_id: row.id, shoot: s.shoot, tone: s.tone, sample })
    return { ok: true, listing: saved.listing, script: asScript(row), usage: { ...usage, scripts_today: usage.scripts_today + 1 } }
  })

/* ───────── "Change this line" on a guest's camera (slice 5, Dec 16 2026) ─────────
   Candy: keep "Change this line" on the camera, as a pop-up. A guest's script
   is signed, so a changed line comes back signed again: the server checks the
   old signature, checks the new line as the script page checks one, and signs
   the script with the new line in it. "Try another" is a model call, counted
   per browser and per network under its own name. */
import type { Sheet } from './realtors/video/script'

type QuickScriptBody = z.infer<typeof QuickScriptIn>

/** The guest's sheet and pick, only for a script this server signed. */
async function signedGuestScript(listing: z.infer<typeof SheetIn>, s: QuickScriptBody): Promise<{ sheet: Sheet; ask: ScriptAsk; pick: { shoot: QuickScriptBody['shoot']; tone: VideoTone; length: Length; camera: QuickScriptBody['camera'] }; address: string } | null> {
  const sample = listing.source === 'link' && isSampleUrl(listing.url)
  const facts = sample ? { ...SAMPLE_FACTS } : cleanFacts(listing.facts)
  const pick = { shoot: s.shoot, tone: s.tone, length: s.length as Length, camera: s.camera }
  if (!(await checkQuick(quickPayload(facts.address, pick, s.shots), s.sig, signKey()))) return null
  const sheet: Sheet = { facts, details: sample ? [...SAMPLE_DETAILS] : cleanChips(listing.details, DETAILS_MAX), must_say: cleanChips(listing.must_say, SAY_MAX), never_say: cleanChips(listing.never_say, SAY_MAX) }
  const ask: ScriptAsk = { shoot: pick.shoot, tone: pick.tone, length: pick.length, camera: pick.camera, rooms: [], story: '', open_house: '' }
  return { sheet, ask, pick, address: facts.address }
}

export type GuestLineOptionsResult = { ok: true; options: string[] } | { ok: false; reason: 'off' | 'unavailable' | 'not_ours' | 'slow_down' | 'not_set_up' | 'failed' }

/** "Try another line" on a guest's camera: up to three other versions of the
 *  shot's line, each checked like a written line. */
export const guestTouchQuickLine = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ listing: SheetIn, script: QuickScriptIn, shot: z.number().int().min(0).max(ROOM_KEYS.length), tried: z.array(z.string().max(600)).max(12), anon_session_id: z.string().max(64).optional() }).parse(d))
  .handler(async ({ data }): Promise<GuestLineOptionsResult> => {
    const admin = await adminDb()
    const who = await reader(data.anon_session_id ?? null)
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, who?.userId ?? null))) return { ok: false, reason: 'off' }
    if (!who || !signKey()) return { ok: false, reason: 'unavailable' }
    const g = await signedGuestScript(data.listing, data.script)
    if (!g || !data.script.shots[data.shot]) return { ok: false, reason: 'not_ours' }
    const { today } = await import('./bits/tier.server')
    const { ipSubjectKey } = await import('./jokes/session.server')
    const net = who.userId ? null : ipSubjectKey()
    const may = await takeRead(admin, { subject: `${who.subject}#line`, userId: who.userId }, 'line', today().day, net ? `${net}#line` : null)
    if (may !== 'ok') return { ok: false, reason: may === 'limit' ? 'slow_down' : may === 'not_set_up' ? 'not_set_up' : 'failed' }
    const { touchLine } = await import('./realtors/video/script.server')
    const options = await touchLine(g.sheet, g.ask, { shots: data.script.shots }, data.shot, data.tried)
    await track(admin, who, 'realtor_line_funnier', { shot: data.shot + 1, tone: g.pick.tone, shoot: g.pick.shoot, got: options?.length ?? 0, guest: true, quick: true })
    return options?.length ? { ok: true, options } : { ok: false, reason: 'failed' }
  })

export type GuestKeepLineResult =
  | { ok: true; script: GuestQuickScript }
  | { ok: false; reason: 'off' | 'unavailable' | 'not_ours' | 'failed' }
  | { ok: false; reason: 'rule'; rule: string }

/** Keep a line a guest typed, or a version they picked: checked like a line
 *  on the script page, and the script comes back signed with it in. */
export const guestKeepQuickLine = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ listing: SheetIn, script: QuickScriptIn, shot: z.number().int().min(0).max(ROOM_KEYS.length), line: z.string().trim().max(600).optional(), text: z.string().trim().max(200).optional(), how: z.enum(['edit', 'funnier']), anon_session_id: z.string().max(64).optional() }).parse(d))
  .handler(async ({ data }): Promise<GuestKeepLineResult> => {
    const admin = await adminDb()
    const who = await reader(data.anon_session_id ?? null)
    const { realtorsVideoOpenFor } = await import('./realtors/video/open')
    if (!(await realtorsVideoOpenFor(admin, who?.userId ?? null))) return { ok: false, reason: 'off' }
    if (!who || !signKey()) return { ok: false, reason: 'unavailable' }
    const g = await signedGuestScript(data.listing, data.script)
    const was = data.script.shots[data.shot]
    if (!g || !was) return { ok: false, reason: 'not_ours' }
    // with "no voice" nobody speaks: the words on screen are the line
    const line = g.pick.camera === 'text' ? '' : data.line ?? was.line
    const text = data.text ?? was.text
    if ((g.pick.camera !== 'text' && !line) || !text) return { ok: false, reason: 'rule', rule: 'a shot needs its words' }
    const { checkShot } = await import('./realtors/video/script')
    const broke = checkShot({ ...was, line, text }, data.shot, g.sheet, g.ask, data.how === 'edit' ? 'agent' : 'writer')
    if (broke.length) return { ok: false, reason: 'rule', rule: broke[0]!.rule }
    const shots = data.script.shots.map((s, i) => (i === data.shot ? { ...s, line, text } : s))
    let sig: string
    try { sig = await signQuick(quickPayload(g.address, g.pick, shots), signKey()) } catch { return { ok: false, reason: 'failed' } }
    await track(admin, who, data.how === 'edit' ? 'realtor_line_edited' : 'realtor_line_funnier_kept', { shot: data.shot + 1, tone: g.pick.tone, shoot: g.pick.shoot, guest: true, quick: true })
    return { ok: true, script: { ...g.pick, shots, sig } }
  })
