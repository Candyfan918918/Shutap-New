import { pageMeta } from '@/lib/seo/page-meta'
// Admin · Realtor videos (Dec 6 2026, slice 5): where real agents drop off,
// from the first screen to a video saved to their phone. Real users only.
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { AdminShell } from '@/components/AdminShell'
import { adminRealtorsReport, type RealtorsReport } from '@/lib/admin-realtors.functions'

export const Route = createFileRoute('/_authenticated/admin/realtors')({
  head: () => ({ meta: [...pageMeta('Admin · Realtor videos — Shutap', 'Private numbers for Shutap for Realtors.', '/admin/realtors'), { name: 'robots', content: 'noindex' }] }),
  component: () => (
    <div data-ph-private style={{ display: 'contents' }}>
      <AdminRealtorsPage />
    </div>
  ),
})

const CARD = { border: '1px solid #ead9e0', borderRadius: 14, padding: 16, background: '#fff' } as const
const TH = { textAlign: 'left', fontSize: 12, fontWeight: 700, color: '#6f666c', padding: '6px 8px', borderBottom: '1px solid #ead9e0' } as const
const TD = { padding: '8px', borderBottom: '1px solid #f4eaee', fontSize: 14 } as const
const NUM = { ...TD, textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const
const P = { margin: '6px 0 0', fontSize: 14 } as const

function AdminRealtorsPage() {
  const load = useServerFn(adminRealtorsReport)
  const [days, setDays] = useState<1 | 7 | 30>(7)
  const [data, setData] = useState<RealtorsReport | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    let off = false
    setData(null)
    load({ data: { days } }).then((r) => { if (!off) { setData(r); setErr(null) } }).catch((e) => { if (!off) setErr(e instanceof Error ? e.message : 'load failed') })
    return () => { off = true }
  }, [days, load])
  const top = data?.funnel[0]?.people ?? 0
  const pct = (n: number | null) => (n === null ? '—' : `${n}%`)
  const list = (rows: { what: string; n: number }[]) => (rows.length ? rows.map((r) => `${r.what} ${r.n}`).join(' · ') : 'none')
  const notSetUp = data ? Object.values(data.totals).some((v) => v === null) : false
  return (
    <AdminShell title="Realtor videos" subtitle="Real users only. Your own accounts and browsers are left out."
      right={<div style={{ display: 'flex', gap: 6 }}>{([1, 7, 30] as const).map((d) => <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d} style={{ height: 32, padding: '0 12px', borderRadius: 999, border: '1px solid #ead9e0', background: days === d ? '#17131a' : '#fff', color: days === d ? '#fff' : '#17131a', font: 'inherit', fontSize: 13, cursor: 'pointer' }}>{d === 1 ? '24h' : `${d}d`}</button>)}</div>}>
      {err && <p style={{ color: '#b3261e' }}>{err}</p>}
      {!data && !err && <p style={{ color: '#6f666c' }}>One moment…</p>}
      {data && (
        <div style={{ display: 'grid', gap: 16 }}>
          {notSetUp && <p style={{ ...CARD, margin: 0, color: '#8e1043', fontSize: 14 }}>Some numbers show “not set up”: a realtor video database file has not been run yet, so that table is not there.</p>}
          <div style={CARD}>
            <b>Funnel, last {data.days === 1 ? '24 hours' : `${data.days} days`}</b>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
              <thead><tr><th style={TH}>Step</th><th style={{ ...TH, textAlign: 'right' }}>People</th><th style={{ ...TH, textAlign: 'right' }}>Of those who opened</th><th style={{ ...TH, textAlign: 'right' }}>Of the step before</th><th style={TH} /></tr></thead>
              <tbody>
                {data.funnel.map((r) => (
                  <tr key={r.key}>
                    <td style={TD}>{r.label}</td><td style={NUM}>{r.people}</td><td style={NUM}>{pct(r.ofFirst)}</td><td style={NUM}>{pct(r.ofPrevious)}</td>
                    <td style={{ ...TD, width: '30%' }}><div style={{ height: 8, borderRadius: 999, background: '#f4eaee' }}><div style={{ height: 8, borderRadius: 999, background: '#c2185b', width: `${top ? Math.round((r.people / top) * 100) : 0}%` }} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!top && <p style={{ color: '#6f666c', fontSize: 13, margin: '10px 0 0' }}>No real user has opened it in this period. The page is still hidden from everyone but you.</p>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            {([['Listings saved (all time)', data.totals.listings], ['Scripts written', data.totals.scripts], ['Videos made', data.totals.videos_made], ['Videos saved to a phone', data.totals.videos_saved], ['Videos kept now', data.totals.videos_kept], ['End cards filled in (all time)', data.totals.end_cards]] as const).map(([k, v]) => (
              <div key={k} style={CARD}><div style={{ fontSize: 12, color: '#6f666c' }}>{k}</div><div style={{ fontSize: v === null ? 16 : 26, fontWeight: 800 }}>{v === null ? 'not set up' : v}</div></div>
            ))}
          </div>
          <div style={CARD}>
            <b>Reading the listing</b>
            <p style={P}>{data.reads.ok} read into a fact sheet · not read: {list(data.reads.failed)}</p>
            <p style={P}>Sites the links were on: {list(data.reads.hosts)}</p>
            <p style={P}>“Refresh facts” taps that read the page again: {data.reads.refreshed}</p>
          </div>
          <div style={CARD}>
            <b>Scripts</b>
            <p style={P}>{data.scripts.written} written ({data.scripts.again} of them “Write it again”) · {data.scripts.failed} asks where no script passed every check · {data.scripts.guard} stopped by the Guard</p>
            <p style={P}>By video: {list(data.scripts.by_video)}</p>
            <p style={P}>By tone: {list(data.scripts.by_tone)}</p>
            <p style={P}>On a line: {data.lines.funnier} “Funnier” or “Another way” taps, {data.lines.funnier_kept} versions kept, {data.lines.edited} edits, {data.lines.locked} locks</p>
          </div>
          <div style={CARD}>
            <b>Videos</b>
            <p style={P}>By video: {list(data.videos.by_video)}</p>
            <p style={P}>By tone: {list(data.videos.by_tone)} · who’s on camera: {list(data.videos.by_camera)}</p>
            <p style={P}>With the agent’s own end card: {data.videos.with_card} · text styles: {list(data.videos.text_styles)}</p>
          </div>
          <div style={CARD}>
            <b>What went wrong</b>
            <p style={P}>Filming and making the video: {list(data.problems)}</p>
            <p style={P}>Mic on “What do you tell buyers about this house?”: {list(data.mic)} · skipped that step: {data.story_skips}</p>
            <p style={P}>Reached the plan’s limit: {list(data.limits)}</p>
          </div>
          <div style={CARD}>
            <b>Shorter first video (not switched on yet)</b>
            <p style={P}>“Shoot now”: {data.quick.shoot_now} taps, {data.quick.shoot_now_people} people · “Customize first”: {data.quick.customize} taps, {data.quick.customize_people} people</p>
            <p style={P}>Customize menu, rows opened: {list(data.quick.rows)} · settings changed: {list(data.quick.changes)}</p>
            <p style={P}>“Change this line” on the camera: opened {data.quick.line_sheet_opened}, line changed {data.quick.line_changed} · camera flips: {data.quick.flips}</p>
          </div>
          <p style={{ color: '#6f666c', fontSize: 12 }}>Left out: {data.left_out.admin_accounts} admin account(s), {data.left_out.admin_browsers} browser(s) an admin was seen on, {data.left_out.events} of their events in this period. Funnel steps count distinct people; the other lines count events in the period. Events of the old realtor kit are not counted here.</p>
        </div>
      )}
    </AdminShell>
  )
}
