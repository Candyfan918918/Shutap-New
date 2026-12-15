// GET /api/public/listing-health — the daily accuracy check of the listing
// reader (Dec 14 2026). It finds two homes for sale in Menlo Park and
// Woodside on its own, reads them the way an agent's link is read, compares
// every box it can against the listing site, tries the by-address route and
// looks at the last day of real reads. See lib/realtors/health/check.ts.
//
// Run each morning by pg_cron. A problem emails the founder. Public on
// purpose, like bit-health, so it is cheap to hit: a run from the last 20
// hours is returned from the log; ?fresh=1 forces a run, at most one per
// 10 minutes. It reads public listings only and stores no user text.
import { createFileRoute } from '@tanstack/react-router'

const CACHE_MS = 20 * 60 * 60 * 1000
const FRESH_FLOOR_MS = 10 * 60 * 1000

export const Route = createFileRoute('/api/public/listing-health')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const fresh = new URL(request.url).searchParams.get('fresh') === '1'
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const db = supabaseAdmin as any
        const { data: last, error } = await db.from('listing_health').select('created_at, source, ok, ms, problems, detail').order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (error) return Response.json({ ok: false, error: 'not set up' }, { status: 503 })
        const age = last ? Date.now() - new Date(last.created_at).getTime() : Infinity
        if (last && (age < FRESH_FLOOR_MS || (!fresh && age < CACHE_MS))) return Response.json({ cached: true, ...last }, { status: last.ok ? 200 : 503 })

        const { runListingHealth } = await import('@/lib/realtors/health/run.server')
        const { alertListingHealth } = await import('@/lib/realtors/health/alert.server')
        let run: Awaited<ReturnType<typeof runListingHealth>>
        try {
          run = await runListingHealth(db)
        } catch (e) {
          run = { ok: false, ms: 0, problems: [`the check itself failed: ${(e instanceof Error ? e.message : String(e)).slice(0, 200)}`], detail: {} }
        }
        await db.from('listing_health').insert({ source: fresh ? 'manual' : 'scheduled', ok: run.ok, ms: run.ms, problems: run.problems, detail: run.detail })
        if (!run.ok) await alertListingHealth(run.problems, run.detail)
        return Response.json({ cached: false, ...run }, { status: run.ok ? 200 : 503 })
      },
    },
  },
})
