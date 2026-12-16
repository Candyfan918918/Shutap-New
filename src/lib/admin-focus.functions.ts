// Admin home (Dec 15 2026): small business + realtors. Admin-only.
// Reads real rows and hands them to the pure builder in ./admin-focus/report.
// Admin accounts and every browser an admin was ever seen on are left out;
// people the founder hides are kept in admin_hidden_people.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { buildFocusReport, type EvRow, type FocusReport, type ProfileRow, type VideoRow, type VisitRow } from './admin-focus/report'
import { pacificDay, pacificMidnight } from './pacific-day'

export type { FocusReport, FocusPerson, FocusProduct } from './admin-focus/report'

async function assertAdmin(ctx: unknown): Promise<void> {
  const c = ctx as { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string }
  const { data, error } = await c.supabase.rpc('has_role', { _user_id: c.userId, _role: 'admin' })
  if (error || !data) throw new Error('Forbidden')
}

async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>, cap = 200_000): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < 1000) break
  }
  return out
}

/** like fetchAll, but a missing table or column gives no rows instead of an error */
async function fetchSoft<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  try { return await fetchAll<T>(build) } catch { return [] }
}

export const FOCUS_RANGES = ['today', '7', '14', '30', '90'] as const
export type FocusRange = (typeof FOCUS_RANGES)[number]
const HISTORY_DAYS = 90
const COUNT_AGAIN = 'count'

export const adminFocusReport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ range: z.enum(FOCUS_RANGES).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<FocusReport & { range: FocusRange }> => {
    await assertAdmin(context)
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const db = supabaseAdmin as any
    const now = Date.now()
    const range: FocusRange = data.range ?? '7'
    const since = range === 'today' ? pacificMidnight(pacificDay(now)) : now - Number(range) * 86_400_000
    const from = new Date(now - HISTORY_DAYS * 86_400_000).toISOString()

    const evCols = 'user_id, session_id, name, properties, ts'
    const [roles, named, pvSb, pvRe, visits, regions, videos, shops, listings, hiddenRows] = await Promise.all([
      fetchAll<{ user_id: string }>((f, t) => db.from('user_roles').select('user_id').eq('role', 'admin').order('user_id').range(f, t)),
      fetchAll<EvRow>((f, t) => db.from('events').select(evCols).gte('ts', from)
        .or('name.like.sb_*,name.like.shop_*,name.like.rv_*,name.like.realtor_*').order('ts').range(f, t)),
      fetchAll<EvRow>((f, t) => db.from('events').select(evCols).gte('ts', from).eq('name', 'page_view').like('properties->>path', '/smallbusiness%').order('ts').range(f, t)),
      fetchAll<EvRow>((f, t) => db.from('events').select(evCols).gte('ts', from).eq('name', 'page_view').like('properties->>path', '/realtors%').order('ts').range(f, t)),
      fetchAll<VisitRow & { id: string; is_bot: boolean }>((f, t) => db.from('visits_classified')
        .select('id, user_id, session_id, started_at, path, landing_path, referrer, utm_source, utm_campaign, country, city, is_bot')
        .gte('started_at', from).eq('is_bot', false).order('started_at').range(f, t)),
      fetchSoft<{ id: string; region: string | null }>((f, t) => db.from('visits').select('id, region').gte('started_at', from).not('region', 'is', null).order('started_at').range(f, t)),
      fetchSoft<VideoRow>((f, t) => db.from('shop_videos').select('user_id, product, created_at, saved').order('created_at').range(f, t)),
      fetchSoft<{ user_id: string; city: string | null; country: string | null }>((f, t) => db.from('shops').select('user_id, city, country').order('created_at').range(f, t)),
      fetchSoft<{ user_id: string; city: string | null; state: string | null }>((f, t) => db.from('realtor_listings').select('user_id, city:facts->>city, state:facts->>state').order('created_at').range(f, t)),
      fetchSoft<{ who: string; why: string | null }>((f, t) => db.from('admin_hidden_people').select('who, why').order('who').range(f, t)),
    ])
    // Anyone who opened the admin pages or the labs is the founder or a test
    // browser (non-admins get a 404 there): hidden unless she counts them again.
    const adminPages = await fetchSoft<{ user_id: string | null; session_id: string | null }>((f, t) => db.from('events').select('user_id, session_id').gte('ts', from).eq('name', 'page_view')
      .or('properties->>path.like./admin*,properties->>path.like.*-lab*').order('ts').range(f, t))

    const admins = new Set(roles.map((r) => r.user_id))
    // a browser an admin was ever signed in on is the founder's, signed in or not
    const adminBrowsers = new Set<string>()
    if (admins.size) {
      const ids = [...admins]
      const [seenEv, seenVisit] = await Promise.all([
        fetchAll<{ session_id: string | null }>((f, t) => db.from('events').select('session_id').in('user_id', ids).not('session_id', 'is', null).order('ts', { ascending: false }).range(f, t), 20_000),
        fetchAll<{ session_id: string | null }>((f, t) => db.from('visits').select('session_id').in('user_id', ids).not('session_id', 'is', null).order('started_at', { ascending: false }).range(f, t), 20_000),
      ])
      for (const s of [...seenEv, ...seenVisit]) if (s.session_id) adminBrowsers.add(s.session_id)
    }

    // why = 'count' means she asked to count this person again
    const counted = new Set(hiddenRows.filter((h) => h.why === COUNT_AGAIN).map((h) => h.who))
    const hidden = new Map<string, string>(hiddenRows.filter((h) => h.why !== COUNT_AGAIN).map((h) => [h.who, h.why ?? 'hidden']))
    const owner = new Map<string, string>()
    for (const r of [...named, ...pvSb, ...pvRe, ...visits]) if (r.user_id && r.session_id) owner.set(r.session_id, r.user_id)
    for (const r of adminPages) {
      const uid = r.user_id ?? (r.session_id ? owner.get(r.session_id) : undefined)
      const who = uid ? `u:${uid}` : r.session_id ? `s:${r.session_id}` : null
      if (who && !counted.has(who) && !hidden.has(who)) hidden.set(who, 'opened admin pages (you or a test browser)')
    }

    const regionById = new Map(regions.map((r) => [r.id, r.region]))
    const visitRows: VisitRow[] = visits.map((v) => ({ ...v, region: regionById.get(v.id) ?? null }))

    // profiles of everyone who shows up
    const userIds = new Set<string>()
    for (const r of [...named, ...pvSb, ...pvRe, ...visitRows]) if (r.user_id) userIds.add(r.user_id)
    const idList = [...userIds]
    const profiles: ProfileRow[] = []
    for (let i = 0; i < idList.length; i += 200) {
      const chunk = idList.slice(i, i + 200)
      const { data: rows } = await db.from('profiles').select('user_id, email, full_name, signup_at, created_at').in('user_id', chunk).eq('is_anonymous', false)
      profiles.push(...((rows ?? []) as ProfileRow[]))
    }

    const places = new Map<string, string>()
    for (const s of shops) { const p = [s.city, s.country && s.country !== 'other' ? s.country.toUpperCase() : null].filter(Boolean).join(', '); if (p) places.set(s.user_id, p) }
    for (const l of listings) { const p = [l.city, l.state].filter(Boolean).join(', '); if (p) places.set(l.user_id, p) }

    const report = buildFocusReport({
      now, since,
      events: [...named, ...pvSb, ...pvRe],
      visits: visitRows,
      profiles,
      videos: videos.filter((v) => v.product === 'smallbusiness' || v.product === 'realtors' || v.product == null),
      admins, adminBrowsers,
      hidden,
      places,
    })
    return { ...report, range }
  })

export const adminFocusHide = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    who: z.string().regex(/^(u|s):[A-Za-z0-9-]{4,80}$/),
    hide: z.boolean(),
    why: z.string().trim().max(60).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context)
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const db = supabaseAdmin as any
    // "count again" is kept as a row too, so a rule that hides automatically
    // (opened the admin pages) can't hide this person again
    const { error } = await db.from('admin_hidden_people').upsert({ who: data.who, why: data.hide ? (data.why || 'hidden') : COUNT_AGAIN }, { onConflict: 'who' })
    if (error) throw new Error(error.message)
    return { ok: true }
  })
