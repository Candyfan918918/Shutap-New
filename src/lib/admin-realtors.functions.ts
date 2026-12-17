// Admin numbers for Shutap for Realtors, the video product (Dec 6 2026,
// slice 5). Admin-only. Every number is counted from real rows, and counts
// real users only: admin accounts, every browser an admin account was ever
// seen on (the founder's own phones and computers), and smoke-test events
// are left out. A table or column that is not there yet (a database file
// not run) shows as "not set up", never as a made-up zero.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { quickReport, type QuickReport } from './quickshoot'
import { isVideoEvent, realtorFunnel, tally, type FunnelEvent, type FunnelRow } from './realtors/video/funnel'

async function assertAdmin(ctx: unknown): Promise<void> {
  const c = ctx as { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string }
  const { data, error } = await c.supabase.rpc('has_role', { _user_id: c.userId, _role: 'admin' })
  if (error || !data) throw new Error('Forbidden')
}

async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await build(from, from + 999)
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < 1000) break
  }
  return out
}

type Tally = { what: string; n: number }[]
export type RealtorsReport = {
  days: number
  since: string
  left_out: { admin_accounts: number; admin_browsers: number; events: number }
  funnel: FunnelRow[]
  /** null: the table or column is not there yet (a database file has not been run) */
  totals: { listings: number | null; scripts: number | null; videos_made: number | null; videos_saved: number | null; videos_kept: number | null; end_cards: number | null }
  reads: { ok: number; failed: Tally; hosts: Tally; refreshed: number }
  scripts: { written: number; failed: number; again: number; by_video: Tally; by_tone: Tally; guard: number }
  lines: { funnier: number; funnier_kept: number; edited: number; locked: number }
  videos: { by_video: Tally; by_tone: Tally; by_camera: Tally; with_card: number; text_styles: Tally }
  problems: Tally
  mic: Tally
  /** taps on "Skip" on "What do you tell buyers about this house?" */
  story_skips: number
  limits: Tally
  /** the shorter first video (quickshoot): zeros until its screens ship */
  quick: QuickReport
}

export const adminRealtorsReport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ days: z.union([z.literal(1), z.literal(7), z.literal(30)]).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<RealtorsReport> => {
    await assertAdmin(context)
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const db = supabaseAdmin as any
    const days = data.days ?? 7
    const since = new Date(Date.now() - days * 86_400_000).toISOString()
    type Ev = { user_id: string | null; session_id: string | null; name: string; properties: Record<string, unknown> | null }
    const [roles, all] = await Promise.all([
      fetchAll<{ user_id: string }>((f, t) => db.from('user_roles').select('user_id').eq('role', 'admin').order('user_id').range(f, t)),
      fetchAll<Ev>((f, t) => db.from('events').select('user_id, session_id, name, properties').eq('product', 'realtors').gte('ts', since).order('ts').range(f, t)),
    ])
    // the realtor kit files under the same product name: only the video product's events count here
    const events = all.filter((e) => isVideoEvent(e.name))
    const admins = new Set(roles.map((r) => r.user_id))
    // a browser an admin was ever signed in on is the founder's, signed in or not
    const adminBrowsers = new Set<string>()
    if (admins.size) {
      const seen = await fetchAll<{ session_id: string | null }>((f, t) => db.from('events').select('session_id').in('user_id', [...admins]).not('session_id', 'is', null).order('ts', { ascending: false }).range(f, Math.min(t, 19_999)))
      for (const s of seen) if (s.session_id) adminBrowsers.add(s.session_id)
    }
    const real: FunnelEvent[] = []
    let leftOut = 0
    for (const e of events) {
      const mine = (e.user_id && admins.has(e.user_id)) || (e.session_id && adminBrowsers.has(e.session_id)) || e.properties?.['smoke'] === true
      const who = e.user_id ?? (e.session_id ? `s:${e.session_id}` : null)
      if (mine || !who) { leftOut++; continue }
      real.push({ who, name: e.name, properties: e.properties })
    }
    // an account's events before sign-up were under its browser: fold them together
    const owner = new Map<string, string>()
    for (const e of events) if (e.user_id && e.session_id) owner.set(`s:${e.session_id}`, e.user_id)
    for (const e of real) e.who = owner.get(e.who) ?? e.who

    const notAdmin = (q: any) => (admins.size ? q.not('user_id', 'in', `(${[...admins].join(',')})`) : q)
    // null when the table or column is not there yet
    const count = async (q: any): Promise<number | null> => { const { count: n, error } = await q; return error ? null : n ?? 0 }
    const [listings, scripts, made, saved, kept, cards] = await Promise.all([
      count(notAdmin(db.from('realtor_listings').select('id', { count: 'exact', head: true }))),
      count(notAdmin(db.from('realtor_scripts').select('id', { count: 'exact', head: true }).gte('created_at', since))),
      count(notAdmin(db.from('shop_videos').select('id', { count: 'exact', head: true }).eq('product', 'realtors').gte('created_at', since))),
      count(notAdmin(db.from('shop_videos').select('id', { count: 'exact', head: true }).eq('product', 'realtors').gte('created_at', since).eq('saved', true))),
      count(notAdmin(db.from('shop_videos').select('id', { count: 'exact', head: true }).eq('product', 'realtors').not('storage_path', 'is', null).is('deleted_at', null))),
      count(notAdmin(db.from('realtor_agents').select('user_id', { count: 'exact', head: true }))),
    ])
    const named = (name: string) => real.filter((e) => e.name === name)
    const reads = named('realtor_listing_read')
    const written = named('realtor_script_written')
    const videos = named('realtor_video_made')
    return {
      days, since,
      left_out: { admin_accounts: admins.size, admin_browsers: adminBrowsers.size, events: leftOut },
      funnel: realtorFunnel(real),
      totals: { listings, scripts, videos_made: made, videos_saved: saved, videos_kept: kept, end_cards: cards },
      reads: { ok: reads.filter((e) => e.properties?.['found'] === true).length, failed: tally(reads.filter((e) => e.properties?.['found'] !== true), 'realtor_listing_read', 'reason'), hosts: tally(reads.filter((e) => e.properties?.['via'] === 'link'), 'realtor_listing_read', 'host').slice(0, 8), refreshed: named('realtor_listing_refreshed').length },
      scripts: { written: written.length, failed: named('realtor_script_failed').length, again: written.filter((e) => e.properties?.['again'] === true).length, by_video: tally(written, 'realtor_script_written', 'shoot'), by_tone: tally(written, 'realtor_script_written', 'tone'), guard: named('realtor_guard_blocked').length },
      lines: { funnier: named('realtor_line_funnier').length, funnier_kept: named('realtor_line_funnier_kept').length, edited: named('realtor_line_edited').length, locked: named('realtor_line_locked').filter((e) => e.properties?.['on'] === true).length },
      videos: { by_video: tally(videos, 'realtor_video_made', 'shoot'), by_tone: tally(videos, 'realtor_video_made', 'tone'), by_camera: tally(videos, 'realtor_video_made', 'camera'), with_card: videos.filter((e) => e.properties?.['card'] === true).length, text_styles: tally(videos, 'realtor_video_made', 'style') },
      problems: tally(real, 'rv_film_problem', 'what'),
      mic: tally(real, 'rv_mic', 'how'),
      story_skips: real.filter((e) => e.name === 'rv_story_skip').length,
      limits: tally(real, 'realtor_limit_reached', 'at'),
      quick: quickReport(real, 'realtors'),
    }
  })
