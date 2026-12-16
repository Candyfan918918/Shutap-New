// Admin home (Dec 15 2026): small business + realtors, the two products
// Shutap focuses on. Who is here right now, new / repeating / most active
// people, where they come from (world or US states), each product's funnel,
// and everyone in one table. The founder's own browsers and friends can be
// hidden from every number with one tap; admin accounts never count.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { adminFocusHide, adminFocusReport, FOCUS_RANGES, type FocusPerson, type FocusProduct, type FocusRange, type FocusReport } from '@/lib/admin-focus.functions'
import { FocusMap } from '@/components/admin/FocusMap'
import { US_STATES, countryName } from '@/components/admin/geo-codes'

const INK = '#0b080f'
const MID = '#443c42'
const DIM = '#6f666c'
const LINE = 'rgba(11,8,15,.08)'
const PRODUCT: Record<FocusProduct, { name: string; ink: string; bg: string; ramp: [string, string] }> = {
  smallbusiness: { name: 'Small business', ink: '#3C3489', bg: '#EEEDFE', ramp: ['#DCD9FB', '#26215C'] },
  realtors: { name: 'Realtors', ink: '#085041', bg: '#E1F5EE', ramp: ['#C9EDE0', '#04342C'] },
}
const RANGE_LABEL: Record<FocusRange, string> = { today: 'Today', '7': '7 days', '14': '14 days', '30': '30 days', '90': '90 days' }
type Pick = 'both' | FocusProduct
type Segment = 'all' | 'new' | 'returning' | 'makers' | 'active' | 'guests'
type Report = FocusReport & { range: FocusRange }

const TZ = 'America/Los_Angeles'
function when(iso: string | null, now = Date.now()): string {
  if (!iso) return '—'
  const t = Date.parse(iso)
  const ago = now - t
  if (ago < 60_000) return 'just now'
  if (ago < 3_600_000) return `${Math.round(ago / 60_000)} min ago`
  const day = (x: number) => new Date(x).toLocaleDateString('en-US', { timeZone: TZ })
  const time = new Date(t).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).toLowerCase()
  if (day(t) === day(now)) return `Today ${time}`
  if (day(t) === day(now - 86_400_000)) return `Yesterday ${time}`
  return new Date(t).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' })
}

function where(p: FocusPerson): string {
  if (p.country === 'US') return [p.city, p.region ? p.region : null].filter(Boolean).join(', ') || 'United States'
  if (p.country) return [p.city, countryName(p.country)].filter(Boolean).join(', ')
  return '—'
}

function Chip({ product }: { product: FocusProduct }) {
  const c = PRODUCT[product]
  return <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: c.bg, color: c.ink, whiteSpace: 'nowrap', marginRight: 4 }}>{c.name}</span>
}

const KIND: Record<FocusPerson['kind'], { label: string; bg: string; ink: string }> = {
  new: { label: 'New', bg: '#E6F1FB', ink: '#0C447C' },
  returning: { label: 'Returning', bg: '#FAEEDA', ink: '#633806' },
  signed_up: { label: 'Signed up', bg: '#f3f0f2', ink: MID },
  guest: { label: 'Guest', bg: '#f3f0f2', ink: DIM },
}
function Kind({ p }: { p: FocusPerson }) {
  const k = KIND[p.kind]
  return (
    <span style={{ display: 'inline-flex', gap: 4 }}>
      <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: k.bg, color: k.ink, whiteSpace: 'nowrap' }}>{k.label}</span>
      {p.video_days >= 2 && <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: '#EAF3DE', color: '#27500A', whiteSpace: 'nowrap' }}>Repeat maker</span>}
    </span>
  )
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex', background: '#fff', border: `.5px solid rgba(11,8,15,.14)`, borderRadius: 999, padding: 3 }}>
      {options.map(([k, text]) => (
        <button key={k} onClick={() => onChange(k)} aria-pressed={value === k}
          style={{ padding: '6px 13px', borderRadius: 999, border: 0, cursor: 'pointer', fontFamily: "'Sora',sans-serif", fontSize: 12, fontWeight: 700, background: value === k ? INK : 'transparent', color: value === k ? '#fff' : MID, whiteSpace: 'nowrap' }}>{text}</button>
      ))}
    </div>
  )
}

function Tile({ label, value, sub, on, onClick }: { label: string; value: number | string; sub?: string; on?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} style={{ textAlign: 'left', background: '#fff', border: on ? `1.5px solid ${INK}` : `.5px solid ${LINE}`, borderRadius: 16, padding: '16px 18px', cursor: onClick ? 'pointer' : 'default', fontFamily: 'inherit' }}>
      <div style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: DIM, fontWeight: 700 }}>{label}</div>
      <div style={{ fontFamily: "'Sora',sans-serif", fontSize: 40, lineHeight: 1.1, fontWeight: 800, color: INK, marginTop: 4, fontVariantNumeric: 'tabular-nums', letterSpacing: '-.02em' }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: MID, marginTop: 2 }}>{sub}</div>}
    </button>
  )
}

function ListCard({ title, sub, rows, right, empty, onAll }: { title: string; sub: string; rows: FocusPerson[]; right: (p: FocusPerson) => React.ReactNode; empty: string; onAll: () => void }) {
  return (
    <div style={card}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <h3 style={h3}>{title}</h3>
        {rows.length > 6 && <button onClick={onAll} style={linkBtn}>see all {rows.length}</button>}
      </div>
      <div style={{ fontSize: 12, color: DIM, margin: '2px 0 8px' }}>{sub}</div>
      {rows.length === 0 ? <div style={emptyText}>{empty}</div> : rows.slice(0, 6).map((p, i) => (
        <div key={p.who} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: i ? `.5px solid ${LINE}` : 'none' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</div>
            <div style={{ fontSize: 11.5, color: DIM, marginTop: 2, display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
              {p.products.map((x) => <Chip key={x} product={x} />)}
              <span>{where(p)}</span>
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: MID, whiteSpace: 'nowrap' }}>{right(p)}</div>
        </div>
      ))}
    </div>
  )
}

function Funnel({ product, rows }: { product: FocusProduct; rows: FocusReport['funnels'][FocusProduct] }) {
  const top = rows[0]?.people ?? 0
  const c = PRODUCT[product]
  return (
    <div style={card}>
      <div style={{ marginBottom: 10 }}><Chip product={product} /> <span style={{ fontSize: 12, color: DIM }}>funnel · people</span></div>
      {rows.map((r, i) => (
        <div key={r.key} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 1.3fr) 2fr 44px 48px', gap: 8, alignItems: 'center', padding: '4px 0' }}>
          <div style={{ fontSize: 12.5, color: r.people ? INK : DIM }}>{r.label}</div>
          <div style={{ background: '#f6f3f5', borderRadius: 4, height: 10, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${top ? Math.max(r.people ? 2 : 0, (r.people / top) * 100) : 0}%`, background: c.ink, borderRadius: 4 }} />
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.people}</div>
          <div style={{ fontSize: 11, color: DIM, textAlign: 'right' }}>{i && r.ofPrevious != null ? `${Math.round(r.ofPrevious)}%` : ''}</div>
        </div>
      ))}
      <div style={{ fontSize: 11, color: DIM, marginTop: 6 }}>% = share of the step above</div>
    </div>
  )
}

export function AdminFocusSection() {
  const load = useServerFn(adminFocusReport)
  const hideFn = useServerFn(adminFocusHide)
  const [range, setRange] = useState<FocusRange>('7')
  const [pick, setPick] = useState<Pick>('both')
  const [seg, setSeg] = useState<Segment>('all')
  const [mapView, setMapView] = useState<'world' | 'us'>('world')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [r, setR] = useState<Report | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setBusy(true)
    try { setR((await load({ data: { range } })) as Report); setErr(null) }
    catch (e) { setErr(e instanceof Error ? e.message : 'load failed') }
    finally { if (!quiet) setBusy(false) }
  }, [load, range])

  useEffect(() => { void refresh() }, [refresh])
  // keep "right now" current
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') void refresh(true) }, 60_000)
    return () => clearInterval(id)
  }, [refresh])

  const hide = async (p: FocusPerson, on: boolean) => {
    const why = on ? (window.prompt(`Hide ${p.label} from every number? Note why (optional):`, 'me / test') ?? null) : ''
    if (on && why === null) return
    await hideFn({ data: { who: p.who, hide: on, why: why || undefined } })
    await refresh(true)
  }

  const inPick = useCallback((p: FocusPerson) => pick === 'both' || p.products.includes(pick), [pick])
  const people = useMemo(() => (r?.people ?? []).filter(inPick), [r, inPick])
  const groups = useMemo(() => ({
    new: people.filter((p) => p.kind === 'new').sort((a, b) => Date.parse(b.signed_up_at ?? '') - Date.parse(a.signed_up_at ?? '')),
    returning: people.filter((p) => p.active_days >= 2).sort((a, b) => b.active_days - a.active_days || Date.parse(b.last_seen) - Date.parse(a.last_seen)),
    makers: people.filter((p) => p.video_days >= 2).sort((a, b) => b.video_days - a.video_days),
    active: people.filter((p) => p.actions > 0).sort((a, b) => b.actions - a.actions || b.videos - a.videos),
    guests: people.filter((p) => !p.signed_up_at),
  }), [people])
  const live = (r?.live ?? []).filter(inPick)

  const mapCounts = useMemo(() => {
    const out: Record<string, number> = {}
    let known = 0, us = 0
    for (const p of people) {
      if (mapView === 'world') { const c = p.country ?? '?'; out[c] = (out[c] ?? 0) + 1 }
      else if (p.country === 'US') { us++; if (p.region) { known++; out[p.region] = (out[p.region] ?? 0) + 1 } }
    }
    return { out, known, us }
  }, [people, mapView])
  const ramp: [string, string] = pick === 'both' ? ['#DCE8F6', '#0b080f'] : PRODUCT[pick].ramp

  const table = useMemo(() => {
    const base = seg === 'all' ? people : groups[seg]
    const needle = q.trim().toLowerCase()
    return needle ? base.filter((p) => `${p.label} ${p.source} ${where(p)} ${p.place ?? ''}`.toLowerCase().includes(needle)) : base
  }, [people, groups, seg, q])

  const showAll = (s: Segment) => { setSeg(s); document.getElementById('focus-people')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const products: FocusProduct[] = pick === 'both' ? ['smallbusiness', 'realtors'] : [pick]
  const videos = people.reduce((s, p) => s + p.videos, 0)

  return (
    <section style={{ marginBottom: 40 }}>
      {/* controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <h2 style={{ fontFamily: "'Sora',sans-serif", fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: '-.01em', color: INK }}>Small business + realtors</h2>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Seg label="range" value={range} onChange={setRange} options={FOCUS_RANGES.map((k) => [k, RANGE_LABEL[k]])} />
          <Seg label="product" value={pick} onChange={setPick} options={[['both', 'Both'], ['smallbusiness', 'Small business'], ['realtors', 'Realtors']]} />
        </div>
      </div>

      {err && <div style={{ ...card, color: '#A32D2D', marginBottom: 12 }}>Couldn't load: {err} <button onClick={() => void refresh()} style={linkBtn}>try again</button></div>}
      {!r ? (!err && <div style={{ color: MID, padding: '30px 0' }}>loading…</div>) : (
        <div style={{ opacity: busy ? 0.55 : 1, transition: 'opacity .15s' }}>
          {/* right now */}
          <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14, padding: '12px 16px' }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: live.length ? '#1D9E75' : '#c9c2c6', boxShadow: live.length ? '0 0 0 4px rgba(29,158,117,.15)' : 'none' }} />
            <b style={{ fontSize: 14 }}>Right now · {live.length} {live.length === 1 ? 'person' : 'people'}</b>
            {live.length === 0 && <span style={{ fontSize: 13, color: DIM }}>nobody in the last 15 minutes</span>}
            {live.slice(0, 4).map((p) => (
              <span key={p.who} style={{ fontSize: 12.5, color: MID, display: 'inline-flex', gap: 6, alignItems: 'center', borderLeft: `.5px solid ${LINE}`, paddingLeft: 12 }}>
                {p.products.map((x) => <Chip key={x} product={x} />)}
                <span><b style={{ color: INK }}>{p.label}</b> · {Object.values(p.got_to).at(-1)} · {p.source} · {when(p.last_seen)}</span>
              </span>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: 11, color: DIM }}>updated {when(r.generated_at)} · refreshes every minute</span>
          </div>

          {/* tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 14 }}>
            <Tile label="People" value={people.length} sub={pick === 'both' ? `${people.filter((p) => p.products.includes('smallbusiness')).length} small business · ${people.filter((p) => p.products.includes('realtors')).length} realtors` : `${groups.guests.length} never signed up`} on={seg === 'all'} onClick={() => showAll('all')} />
            <Tile label="New sign-ups" value={groups.new.length} sub="account made in range" on={seg === 'new'} onClick={() => showAll('new')} />
            <Tile label="Repeating" value={groups.returning.length} sub="came back on another day" on={seg === 'returning'} onClick={() => showAll('returning')} />
            <Tile label="Repeat makers" value={groups.makers.length} sub="videos on 2+ days" on={seg === 'makers'} onClick={() => showAll('makers')} />
            <Tile label="Videos made" value={videos} sub={`by ${people.filter((p) => p.videos > 0).length} ${people.filter((p) => p.videos > 0).length === 1 ? 'person' : 'people'}`} />
          </div>

          {/* who */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 14 }}>
            <ListCard title="New users" sub="signed up in range · newest first" rows={groups.new} empty="No sign-ups in this range." onAll={() => showAll('new')}
              right={(p) => <>{when(p.signed_up_at)}<div style={{ fontSize: 11, color: DIM }}>{Object.values(p.got_to).at(-1)}</div></>} />
            <ListCard title="Repeating users" sub="came back on another day · most days first" rows={groups.returning} empty="Nobody has come back on another day yet." onAll={() => showAll('returning')}
              right={(p) => <><b style={{ color: INK }}>{p.active_days}</b> days<div style={{ fontSize: 11, color: DIM }}>last {when(p.last_seen)}</div></>} />
            <ListCard title="Most active" sub="steps taken in range" rows={groups.active} empty="No steps taken in this range." onAll={() => showAll('active')}
              right={(p) => <><b style={{ color: INK }}>{p.actions}</b> steps<div style={{ fontSize: 11, color: DIM }}>{p.videos ? `${p.videos} video${p.videos > 1 ? 's' : ''}` : Object.values(p.got_to).at(-1)}</div></>} />
          </div>

          {/* where */}
          <div style={{ ...card, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <h3 style={h3}>Where people come from</h3>
              <span style={{ fontSize: 12, color: DIM }}>{pick === 'both' ? 'both products' : PRODUCT[pick].name} · {RANGE_LABEL[range].toLowerCase()}</span>
              <div style={{ marginLeft: 'auto' }}><Seg label="map" value={mapView} onChange={setMapView} options={[['world', 'World'], ['us', 'US states']]} /></div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(200px, 1fr)', gap: 18, alignItems: 'start' }}>
              <FocusMap view={mapView} counts={mapCounts.out} ramp={ramp} />
              <div>
                {Object.entries(mapCounts.out).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([code, n]) => {
                  const max = Math.max(...Object.values(mapCounts.out))
                  return (
                    <div key={code} style={{ display: 'grid', gridTemplateColumns: '1fr 60px 30px', gap: 8, alignItems: 'center', fontSize: 12.5, padding: '4px 0' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mapView === 'world' ? countryName(code) : US_STATES[code] ?? code}</span>
                      <span style={{ background: '#f6f3f5', borderRadius: 3, height: 7 }}><span style={{ display: 'block', height: '100%', width: `${(n / max) * 100}%`, background: ramp[1], borderRadius: 3 }} /></span>
                      <b style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{n}</b>
                    </div>
                  )
                })}
                {mapView === 'us' && (
                  <p style={{ fontSize: 11.5, color: DIM, lineHeight: 1.5, marginTop: 10 }}>
                    State known for {mapCounts.known} of {mapCounts.us} US {mapCounts.us === 1 ? 'person' : 'people'}. States are recorded for US visits from Dec 16, 2026; earlier visits only carry the country.
                  </p>
                )}
                {Object.keys(mapCounts.out).length === 0 && <div style={emptyText}>Nobody to map in this range.</div>}
              </div>
            </div>
          </div>

          {/* funnels */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 12, marginBottom: 14 }}>
            {products.map((p) => <Funnel key={p} product={p} rows={r.funnels[p]} />)}
          </div>

          {/* everyone */}
          <div id="focus-people" style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <h3 style={h3}>People · who used what</h3>
              <Seg label="who" value={seg} onChange={setSeg} options={[['all', `All ${people.length}`], ['new', `New ${groups.new.length}`], ['returning', `Repeating ${groups.returning.length}`], ['active', `Active ${groups.active.length}`], ['makers', `Makers ${groups.makers.length}`], ['guests', `Guests ${groups.guests.length}`]]} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search email, place, source" aria-label="search people"
                style={{ marginLeft: 'auto', minWidth: 220, padding: '8px 12px', border: '1px solid rgba(11,8,15,.12)', borderRadius: 10, fontSize: 13 }} />
            </div>
            {table.length === 0 ? <div style={emptyText}>Nobody here in this range.</div> : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: MID }}>
                      {['Who', 'Product', 'Type', 'Got to', 'Steps', 'Videos', 'Days', 'Where', 'From', 'Last seen', ''].map((h) => <th key={h} style={th}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((p) => (
                      <PersonRow key={p.who} p={p} open={open === p.who} onToggle={() => setOpen(open === p.who ? null : p.who)} onHide={() => void hide(p, true)} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {r.hidden.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12.5, color: MID }}>Hidden from every number · {r.hidden.length}</summary>
              <div style={{ ...card, marginTop: 8 }}>
                {r.hidden.map((p) => (
                  <div key={p.who} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: `.5px solid ${LINE}`, fontSize: 13 }}>
                    <b style={{ fontWeight: 600 }}>{p.label}</b>
                    {p.products.map((x) => <Chip key={x} product={x} />)}
                    <span style={{ color: DIM }}>{p.hidden_why} · last {when(p.last_seen)}</span>
                    <button onClick={() => void hide(p, false)} style={{ ...linkBtn, marginLeft: 'auto' }}>count again</button>
                  </div>
                ))}
              </div>
            </details>
          )}

          <p style={{ fontSize: 11, color: DIM, lineHeight: 1.6, marginTop: 12 }}>
            A person is their account when signed in, their browser otherwise; a browser's steps before sign-up count toward the account.
            Repeating = active on 2 or more different days in the last 90 days. Steps = actions on the page (page views not counted).
            Admin accounts ({r.left_out.admin_accounts}) and every browser an admin was ever seen on ({r.left_out.admin_browsers}) are left out, and so is anyone hidden.
            Days are Pacific.
          </p>
        </div>
      )}
    </section>
  )
}

function PersonRow({ p, open, onToggle, onHide }: { p: FocusPerson; open: boolean; onToggle: () => void; onHide: () => void }) {
  return (
    <>
      <tr style={{ borderTop: `.5px solid ${LINE}`, cursor: 'pointer', background: open ? '#fbf9fa' : 'transparent' }} onClick={onToggle}>
        <td style={{ ...td, fontWeight: 600, maxWidth: 230, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</td>
        <td style={td}>{p.products.map((x) => <Chip key={x} product={x} />)}</td>
        <td style={td}><Kind p={p} /></td>
        <td style={{ ...td, color: MID }}>{Object.values(p.got_to).at(-1)}</td>
        <td style={num}>{p.actions}</td>
        <td style={num}>{p.videos}{p.videos_all > p.videos ? <span style={{ color: DIM }}> / {p.videos_all}</span> : ''}</td>
        <td style={num}>{p.active_days}</td>
        <td style={{ ...td, color: MID, whiteSpace: 'nowrap' }}>{where(p)}</td>
        <td style={{ ...td, color: MID, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.source}</td>
        <td style={{ ...td, color: MID, whiteSpace: 'nowrap' }}>{when(p.last_seen)}</td>
        <td style={td}>
          <button onClick={(e) => { e.stopPropagation(); onHide() }} title="hide from every number (me, a friend, a test)" style={linkBtn}>hide</button>
        </td>
      </tr>
      {open && (
        <tr style={{ background: '#fbf9fa' }}>
          <td colSpan={11} style={{ ...td, paddingTop: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, fontSize: 12.5, color: MID, padding: '6px 0 4px' }}>
              {(Object.entries(p.got_to) as Array<[FocusProduct, string]>).map(([x, step]) => <div key={x}><Chip product={x} /> got to: <b style={{ color: INK }}>{step}</b></div>)}
              <div>First seen: <b style={{ color: INK }}>{when(p.first_seen)}</b></div>
              <div>Signed up: <b style={{ color: INK }}>{p.signed_up_at ? when(p.signed_up_at) : 'not yet'}</b></div>
              <div>Videos all time: <b style={{ color: INK }}>{p.videos_all}</b>{p.video_days ? ` on ${p.video_days} day${p.video_days > 1 ? 's' : ''}` : ''}</div>
              {p.place && <div>{p.products.includes('realtors') ? 'Listing' : 'Business'}: <b style={{ color: INK }}>{p.place}</b></div>}
              <div>ID: <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11 }}>{p.who}</span></div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

const card: React.CSSProperties = { background: '#fff', border: `.5px solid ${LINE}`, borderRadius: 16, padding: 16 }
const h3: React.CSSProperties = { fontFamily: "'Sora',sans-serif", fontSize: 14, fontWeight: 800, color: INK, margin: 0 }
const th: React.CSSProperties = { padding: '8px 10px', fontWeight: 600, fontSize: 11, letterSpacing: '.06em', textTransform: 'uppercase', whiteSpace: 'nowrap' }
const td: React.CSSProperties = { padding: '9px 10px', color: '#100c14', verticalAlign: 'middle' }
const num: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
const linkBtn: React.CSSProperties = { background: 'none', border: 0, padding: 0, color: MID, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' }
const emptyText: React.CSSProperties = { color: DIM, fontStyle: 'italic', fontSize: 13, padding: '6px 0' }
