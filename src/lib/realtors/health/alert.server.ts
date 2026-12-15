// Listing reader: the email the founder gets when the daily check finds
// something off. One email per 12 hours while it stays off. It names public
// listings only; no agent's link or text is in it.
import { sendResendEmail } from '@/lib/resend.server'

const ALERT_TO = process.env.BIT_ALERT_TO || 'hello@shutap.com'
const ALERT_FROM = 'Shutap alerts <hello@shutap.com>'
const QUIET_MS = 12 * 60 * 60 * 1000
const KIND = 'listing_health_failed'

export async function alertListingHealth(problems: string[], detail: Record<string, unknown>): Promise<void> {
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const db = supabaseAdmin as any
    const since = new Date(Date.now() - QUIET_MS).toISOString()
    const { count } = await db.from('bit_alerts').select('id', { count: 'exact', head: true }).eq('kind', KIND).gte('created_at', since)
    await db.from('bit_alerts').insert({ kind: KIND, detail: JSON.stringify({ problems, detail }).slice(0, 3000) })
    if ((count ?? 0) > 0) return
    const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
    const homes = (Array.isArray(detail.homes) ? detail.homes : []) as { url?: string }[]
    const text = `This morning's check of the listing reader found ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}.\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nHomes read today:\n${homes.map((h) => `- ${h.url}`).join('\n') || '- none'}\n\nWhat this means: agents pasting a listing link may be seeing a wrong or blank box. They can still fix any box or paste the listing's text.\n\nRun it again: https://shutap.com/api/public/listing-health?fresh=1\nOne email per 12 hours while it keeps failing.`
    const res = await sendResendEmail({
      to: ALERT_TO,
      from: ALERT_FROM,
      subject: `Shutap: the listing reader needs a look (${problems.length} ${problems.length === 1 ? 'problem' : 'problems'})`,
      text,
      html: `<pre style="font:14px/1.5 ui-monospace,monospace;white-space:pre-wrap">${esc(text)}</pre>`,
    })
    if (!res.ok) console.error('[listing-health] email failed', res.error)
  } catch (e) {
    console.error('[listing-health] alert failed', e instanceof Error ? e.message : e)
  }
}
