// The admin home (Dec 15 2026): small business + realtors only.
// Pure: builds every number on the page from rows the server function reads.
// A person is their account when signed in, their browser session otherwise;
// a browser's events before sign-up fold into the account it signed in to.
// Admin accounts and every browser an admin was ever seen on are left out
// before anything is counted; people the founder hid (her test browsers,
// friends) are counted nowhere and listed apart so she can bring them back.
import { funnelOf, FUNNEL_STEPS, type FunnelEvent, type FunnelRow, type FunnelStep } from '../shops/funnel'
import { REALTOR_FUNNEL_STEPS } from '../realtors/video/funnel'
import { pacificDay } from '../pacific-day'

export type FocusProduct = 'smallbusiness' | 'realtors'
export const FOCUS_PRODUCTS: FocusProduct[] = ['smallbusiness', 'realtors']

export type EvRow = { user_id: string | null; session_id: string | null; name: string; properties: Record<string, unknown> | null; ts: string }
export type VisitRow = {
  user_id: string | null; session_id: string | null; started_at: string; path: string | null; landing_path: string | null
  referrer: string | null; utm_source: string | null; utm_campaign: string | null; country: string | null; city: string | null; region: string | null
}
export type ProfileRow = { user_id: string; email: string | null; full_name: string | null; signup_at: string | null; created_at: string | null }
export type VideoRow = { user_id: string; product: string | null; created_at: string; saved: boolean | null }

export type FocusInput = {
  now: number
  /** start of the range being shown (ms) */
  since: number
  events: EvRow[]
  visits: VisitRow[]
  profiles: ProfileRow[]
  videos: VideoRow[]
  admins: Set<string>
  adminBrowsers: Set<string>
  /** who ('u:<id>' or 's:<session>') → why they are hidden */
  hidden: Map<string, string>
  /** user id → the business's or listing's place ("Holland, MI") */
  places: Map<string, string>
}

export type FocusPerson = {
  who: string
  label: string
  email: string | null
  signed_up_at: string | null
  products: FocusProduct[]
  got_to: Partial<Record<FocusProduct, string>>
  /** steps taken in the range (page views not counted) */
  actions: number
  videos: number
  videos_all: number
  video_days: number
  active_days: number
  first_seen: string
  last_seen: string
  source: string
  country: string | null
  region: string | null
  city: string | null
  place: string | null
  kind: 'new' | 'returning' | 'signed_up' | 'guest'
  hidden_why: string | null
}

export type FocusReport = {
  since: string
  generated_at: string
  live: FocusPerson[]
  counts: { people: number; new: number; returning: number; repeat_makers: number; guests: number; videos: number; by_product: Record<FocusProduct, number> }
  lists: { new: FocusPerson[]; returning: FocusPerson[]; most_active: FocusPerson[]; repeat_makers: FocusPerson[] }
  funnels: Record<FocusProduct, FunnelRow[]>
  map: {
    countries: Record<FocusProduct, Record<string, number>>
    regions: Record<FocusProduct, Record<string, number>>
    /** people with a known US state, per product */
    region_known: Record<FocusProduct, number>
    us_people: Record<FocusProduct, number>
  }
  people: FocusPerson[]
  hidden: FocusPerson[]
  left_out: { admin_accounts: number; admin_browsers: number }
}

export const LIVE_MS = 15 * 60_000

/** Which product an event belongs to, from its name (the product column used
 *  to keep its 'bits' default for every browser event), or for a page view
 *  from its path. */
export function productOfEvent(name: string, properties: Record<string, unknown> | null): FocusProduct | null {
  if (name.startsWith('sb_') || name.startsWith('shop_')) return 'smallbusiness'
  if (name.startsWith('rv_') || name.startsWith('realtor_')) return 'realtors'
  if (name === 'page_view') return productOfPath(typeof properties?.['path'] === 'string' ? (properties['path'] as string) : null)
  return null
}

export function productOfPath(path: string | null | undefined): FocusProduct | null {
  if (!path) return null
  if (path === '/smallbusiness' || path.startsWith('/smallbusiness/') || path.startsWith('/smallbusiness?')) return 'smallbusiness'
  if (path === '/realtors' || path.startsWith('/realtors/') || path.startsWith('/realtors?')) return 'realtors'
  return null
}

// anyone with any activity on the product visited its page
const VISITED: FunnelStep = { key: 'visited', label: 'Visited the page', test: () => true }
const STEPS: Record<FocusProduct, FunnelStep[]> = { smallbusiness: FUNNEL_STEPS, realtors: REALTOR_FUNNEL_STEPS }

function hostOf(ref: string | null): string | null {
  if (!ref) return null
  try { const h = new URL(ref).hostname.replace(/^www\./, ''); return h && !h.endsWith('shutap.com') ? h : null } catch { return null }
}

function sourceOf(v: VisitRow | undefined): string {
  if (!v) return 'direct'
  if (v.utm_source) return v.utm_campaign ? `${v.utm_source} · ${v.utm_campaign}` : v.utm_source
  return hostOf(v.referrer) ?? 'direct'
}

type Acc = {
  who: string
  products: Set<FocusProduct>
  first: number
  last: number
  lastInRange: number
  days: Set<string>
  actions: number
  furthest: Partial<Record<FocusProduct, number>>
  visits: VisitRow[]
  inRange: boolean
}

export function buildFocusReport(inp: FocusInput): FocusReport {
  const { now, since } = inp
  const isAdmin = (u: string | null, s: string | null) => (!!u && inp.admins.has(u)) || (!!s && inp.adminBrowsers.has(s))

  // a browser's activity folds into the account it was signed in to
  const owner = new Map<string, string>()
  for (const r of [...inp.events, ...inp.visits]) if (r.user_id && r.session_id) owner.set(r.session_id, r.user_id)
  const whoOf = (u: string | null, s: string | null): string | null => {
    const uid = u ?? (s ? owner.get(s) ?? null : null)
    if (uid) return `u:${uid}`
    return s ? `s:${s}` : null
  }

  const people = new Map<string, Acc>()
  const get = (who: string): Acc => {
    let a = people.get(who)
    if (!a) { a = { who, products: new Set(), first: Infinity, last: 0, lastInRange: 0, days: new Set(), actions: 0, furthest: {}, visits: [], inRange: false }; people.set(who, a) }
    return a
  }
  const touch = (a: Acc, t: number, p: FocusProduct) => {
    a.first = Math.min(a.first, t)
    a.last = Math.max(a.last, t)
    a.days.add(pacificDay(t))
    if (t >= since) { a.inRange = true; a.products.add(p); a.lastInRange = Math.max(a.lastInRange, t) }
  }

  // funnel input, in range only
  const fe: Record<FocusProduct, FunnelEvent[]> = { smallbusiness: [], realtors: [] }

  for (const e of inp.events) {
    if (isAdmin(e.user_id, e.session_id) || e.properties?.['smoke'] === true) continue
    const p = productOfEvent(e.name, e.properties)
    if (!p) continue
    const who = whoOf(e.user_id, e.session_id)
    if (!who) continue
    const t = Date.parse(e.ts)
    const a = get(who)
    touch(a, t, p)
    if (t < since) continue
    if (e.name !== 'page_view') a.actions++
    fe[p].push({ who, name: e.name, properties: e.properties })
    STEPS[p].forEach((s, i) => { if (s.test({ who, name: e.name, properties: e.properties }) && i > (a.furthest[p] ?? -1)) a.furthest[p] = i })
  }

  // every visit of a person (any page) gives their source and place;
  // a visit that landed on a product page is activity on that product
  const visitsBy = new Map<string, VisitRow[]>()
  for (const v of inp.visits) {
    if (isAdmin(v.user_id, v.session_id)) continue
    const who = whoOf(v.user_id, v.session_id)
    if (!who) continue
    const list = visitsBy.get(who) ?? []
    list.push(v)
    visitsBy.set(who, list)
    const p = productOfPath(v.landing_path) ?? productOfPath(v.path)
    if (!p) continue
    const t = Date.parse(v.started_at)
    const a = get(who)
    touch(a, t, p)
    if (t >= since) fe[p].push({ who, name: '__visit', properties: null })
  }

  const profiles = new Map(inp.profiles.map((p) => [p.user_id, p]))
  const videosBy = new Map<string, VideoRow[]>()
  for (const v of inp.videos) {
    if (inp.admins.has(v.user_id)) continue
    const list = videosBy.get(v.user_id) ?? []
    list.push(v)
    videosBy.set(v.user_id, list)
  }

  const toPerson = (a: Acc): FocusPerson => {
    const uid = a.who.startsWith('u:') ? a.who.slice(2) : null
    const prof = uid ? profiles.get(uid) : undefined
    const vids = uid ? videosBy.get(uid) ?? [] : []
    const vs = (visitsBy.get(a.who) ?? []).slice().sort((x, y) => Date.parse(x.started_at) - Date.parse(y.started_at))
    const latestWith = (k: 'country' | 'region' | 'city') => { for (let i = vs.length - 1; i >= 0; i--) { const v = vs[i]![k]; if (v) return v } return null }
    const signedUp = prof?.signup_at ?? prof?.created_at ?? null
    const got: Partial<Record<FocusProduct, string>> = {}
    for (const p of a.products) {
      const i = a.furthest[p]
      got[p] = i == null ? 'Visited the page' : STEPS[p][i]!.label
    }
    const videoDays = new Set(vids.map((v) => pacificDay(Date.parse(v.created_at)))).size
    const isNew = !!(signedUp && Date.parse(signedUp) >= since)
    return {
      who: a.who,
      // a guest can hold a temporary (anonymous) account: no profile, still a guest
      label: prof?.email || prof?.full_name || `Guest · ${a.who.slice(2, 6)}`,
      email: prof?.email ?? null,
      signed_up_at: signedUp,
      products: FOCUS_PRODUCTS.filter((p) => a.products.has(p)),
      got_to: got,
      actions: a.actions,
      videos: vids.filter((v) => Date.parse(v.created_at) >= since).length,
      videos_all: vids.length,
      video_days: videoDays,
      active_days: a.days.size,
      first_seen: new Date(a.first).toISOString(),
      last_seen: new Date(a.last).toISOString(),
      source: sourceOf(vs[0]),
      country: latestWith('country'),
      region: latestWith('region'),
      city: latestWith('city'),
      place: uid ? inp.places.get(uid) ?? null : null,
      kind: isNew ? 'new' : a.days.size >= 2 ? 'returning' : prof ? 'signed_up' : 'guest',
      hidden_why: inp.hidden.get(a.who) ?? null,
    }
  }

  const all = [...people.values()].filter((a) => a.inRange).map(toPerson)
  const hidden = all.filter((p) => p.hidden_why != null)
  const shown = all.filter((p) => p.hidden_why == null)
  const byLast = (x: FocusPerson, y: FocusPerson) => Date.parse(y.last_seen) - Date.parse(x.last_seen)

  const newcomers = shown.filter((p) => p.kind === 'new').sort((x, y) => Date.parse(y.signed_up_at!) - Date.parse(x.signed_up_at!))
  const returning = shown.filter((p) => p.active_days >= 2).sort((x, y) => y.active_days - x.active_days || byLast(x, y))
  const makers = shown.filter((p) => p.video_days >= 2).sort((x, y) => y.video_days - x.video_days || y.videos_all - x.videos_all)
  const active = shown.filter((p) => p.actions > 0).sort((x, y) => y.actions - x.actions || y.videos - x.videos || byLast(x, y))

  const funnels = {} as Record<FocusProduct, FunnelRow[]>
  const hiddenSet = new Set(hidden.map((p) => p.who))
  for (const p of FOCUS_PRODUCTS) {
    const evs = fe[p].filter((e) => !hiddenSet.has(e.who))
    funnels[p] = funnelOf([VISITED, ...STEPS[p]], evs)
  }

  const countries = { smallbusiness: {}, realtors: {} } as Record<FocusProduct, Record<string, number>>
  const regions = { smallbusiness: {}, realtors: {} } as Record<FocusProduct, Record<string, number>>
  const regionKnown = { smallbusiness: 0, realtors: 0 } as Record<FocusProduct, number>
  const usPeople = { smallbusiness: 0, realtors: 0 } as Record<FocusProduct, number>
  const byProduct = { smallbusiness: 0, realtors: 0 } as Record<FocusProduct, number>
  for (const person of shown) {
    for (const p of person.products) {
      byProduct[p]++
      const c = person.country ?? '?'
      countries[p][c] = (countries[p][c] ?? 0) + 1
      if (c === 'US') {
        usPeople[p]++
        if (person.region) { regions[p][person.region] = (regions[p][person.region] ?? 0) + 1; regionKnown[p]++ }
      }
    }
  }

  const live = shown.filter((p) => now - Date.parse(p.last_seen) <= LIVE_MS).sort(byLast)

  return {
    since: new Date(since).toISOString(),
    generated_at: new Date(now).toISOString(),
    live,
    counts: {
      people: shown.length,
      new: newcomers.length,
      returning: returning.length,
      repeat_makers: makers.length,
      guests: shown.filter((p) => !p.signed_up_at).length,
      videos: shown.reduce((s, p) => s + p.videos, 0),
      by_product: byProduct,
    },
    lists: { new: newcomers.slice(0, 25), returning: returning.slice(0, 25), most_active: active.slice(0, 25), repeat_makers: makers.slice(0, 25) },
    funnels,
    map: { countries, regions, region_known: regionKnown, us_people: usPeople },
    people: shown.sort(byLast).slice(0, 400),
    hidden: hidden.sort(byLast),
    left_out: { admin_accounts: inp.admins.size, admin_browsers: inp.adminBrowsers.size },
  }
}
