// Realtors lab (Dec 5 2026): the admin bench for the realtor video scripts,
// before any agent sees one. Start from an invented listing or read a real
// link, pick the video, write it in all three tones, and rate each script
// pick / cut / rewrite. It runs the real writer (two models, the checks, the
// fact reading) and shows everything: every draft, what was flagged, how
// close the tones are to each other. Nothing here is counted or shown to
// anyone else.
import { useEffect, useState } from 'react'
import { labScriptEvals, labWriteScript, rateLabScript, readListingSheet, type LabScriptLedger, type LabScriptResult } from '@/lib/realtors-video.functions'
import { EMPTY_FACTS, FACT_FIELDS, type Facts } from '@/lib/realtors/video/facts'
import { OVERLAP_MAX, shotPlan, type Script } from '@/lib/realtors/video/script'
import { CAMERAS, ROOM_KEYS, SHOOTS, TONES, cameraAllowed, unitFor, defaultLength, lengthLabel, propertyKind, roomName, roomsFor, shootByKey, type Length, type RoomKey, type ShootKey, type VideoCamera, type VideoTone } from '@/lib/realtors/video/shoots'
import { anonSessionId } from '@/pages/home/joke/jokeClient'
import { clipKey, endCardFor } from '@/lib/realtors/video/film'
import { RealtorFilm } from './Film'
import '@/components/feed/feed.css'
import '@/pages/smallbusiness/smallbusiness.css'
import './video.css'

type SheetForm = { facts: Facts; details: string; must_say: string; never_say: string }
type AskForm = { shoot: ShootKey; length: Length; camera: VideoCamera; rooms: RoomKey[]; story: string; open_house: string }
type ToneRun = { state: 'waiting' | 'writing' | 'done' | 'error'; result?: LabScriptResult; error?: string; rated?: string; notes: string; saved?: 'saving' | 'saved' | 'failed' }
type Run = { id: number; sheet: SheetForm; ask: AskForm; tones: Record<VideoTone, ToneRun> }

/** Three invented listings to start from (never real ones). Change anything. */
const SAMPLES: { label: string; sheet: SheetForm; ask: Partial<AskForm> }[] = [
  {
    label: 'house',
    sheet: { facts: { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2', home: '1,640 sq ft', lot: '6,200 sq ft', year: '1952', type: 'Single family', parking: '2-car garage', city: 'Menlo Park, CA', neighborhood: 'The Willows', schools: 'Menlo Park City School District' }, details: 'Original hardwood floors, Remodeled kitchen, Fireplace, South-facing backyard, Heritage oak', must_say: '', never_say: '' },
    ask: { story: 'The light in the kitchen at four in the afternoon is the reason I took this listing.', open_house: 'Saturday 1 to 4' },
  },
  {
    label: 'condo',
    sheet: { facts: { ...EMPTY_FACTS, address: '88 Harbor Street, Unit 5C', price: '$748,000', beds: '1', baths: '1', home: '710 sq ft', year: '2008', type: 'Condo', hoa: '$612/mo', parking: '1 space', city: 'Oakland, CA' }, details: 'Bay view, Quartz counters, Walk-in closet', must_say: '', never_say: 'cozy' },
    ask: { story: '', open_house: 'Sunday 2 to 4' },
  },
  {
    label: 'land',
    sheet: { facts: { ...EMPTY_FACTS, address: '0 Ridge Road', price: '$310,000', lot: '2.4 acres', type: 'Land', city: 'Placerville, CA' }, details: 'Corner lot', must_say: '', never_say: '' },
    ask: { story: 'Power is at the road and the lot is flat at the top.', open_house: '' },
  },
]

const INPUT = { height: 38, borderRadius: 999, border: '1px solid #e9d3dc', padding: '0 14px', font: 'inherit', width: '100%', boxSizing: 'border-box' } as const
const AREA = { borderRadius: 12, border: '1px solid #e9d3dc', padding: 10, font: 'inherit', width: '100%', boxSizing: 'border-box' } as const
const LABEL = { fontSize: 13, fontWeight: 700 } as const
const list = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
const toneName = (t: VideoTone) => TONES.find((x) => x.key === t)!.name
const blankTones = (): Record<VideoTone, ToneRun> => ({ funny: { state: 'waiting', notes: '' }, trust: { state: 'waiting', notes: '' }, luxury: { state: 'waiting', notes: '' } })

function ScriptRows({ script, quiet, unit = 'shot' }: { script: Script; quiet?: boolean; unit?: 'shot' | 'take' }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {script.shots.map((s, i) => (
        <div key={i} style={{ background: quiet ? 'transparent' : '#fdf6f8', borderRadius: 12, padding: quiet ? '2px 0' : 10 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: '#c2185b' }}>{unit.toUpperCase()} {i + 1} OF {script.shots.length} · {s.room.toUpperCase()} · {s.seconds} SEC</p>
          {s.line && <p style={{ margin: '2px 0 0', fontSize: 15, fontWeight: 600 }}>{s.line}</p>}
          {s.how && <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#c2185b' }}><span style={{ color: '#8f898d', fontSize: 12 }}>how: </span>{s.how}</p>}
          <p style={{ margin: '2px 0 0', fontSize: 13.5 }}><span style={{ color: '#8f898d', fontSize: 12 }}>on screen: </span>{s.text}</p>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#4e4549' }}><span style={{ color: '#8f898d', fontSize: 12 }}>film: </span>{s.move}</p>
        </div>
      ))}
    </div>
  )
}

export function RealtorsLab() {
  const [sheet, setSheet] = useState<SheetForm>(SAMPLES[0]!.sheet)
  const [ask, setAsk] = useState<AskForm>({ shoot: 'reveal', length: 15, camera: 'me', rooms: [...ROOM_KEYS], story: SAMPLES[0]!.ask.story ?? '', open_house: SAMPLES[0]!.ask.open_house ?? '' })
  const [runs, setRuns] = useState<Run[]>([])
  const [ledger, setLedger] = useState<LabScriptLedger | null>(null)
  const [source, setSource] = useState('')
  const [reading, setReading] = useState<string | null>(null)
  /** a written script being filmed on this phone */
  const [filming, setFilming] = useState<{ script: Script; camera: VideoCamera; tone: VideoTone; shoot: ShootKey; facts: Facts } | null>(null)
  const busy = runs.some((r) => Object.values(r.tones).some((t) => t.state === 'writing' || t.state === 'waiting'))

  const refresh = () => { labScriptEvals({ data: {} }).then(setLedger).catch(() => {}) }
  useEffect(refresh, [])

  const kind = propertyKind(sheet.facts.type)
  const shoot = shootByKey(ask.shoot)!
  const plan = shotPlan({ ...ask, tone: 'trust' }, sheet.facts.type)
  const setTone = (id: number, tone: VideoTone, p: Partial<ToneRun>) => setRuns((rs) => rs.map((r) => (r.id === id ? { ...r, tones: { ...r.tones, [tone]: { ...r.tones[tone], ...p } } } : r)))

  async function read() {
    const v = source.trim()
    if (v.length < 8) return
    setReading('reading…')
    const isLink = /^(https?:\/\/|www\.)\S+$/i.test(v) || (!/\s/.test(v) && v.includes('.'))
    const r = await readListingSheet({ data: { ...(isLink ? { url: v } : { text: v }), anon_session_id: anonSessionId() } }).catch(() => null)
    if (r?.ok) {
      setSheet({ facts: { ...EMPTY_FACTS, ...r.facts }, details: r.details.join(', '), must_say: '', never_say: '' })
      setAsk((a) => ({ ...a, open_house: r.facts.open_house || '' }))
      setReading(`read from ${r.host ?? 'the text'} · ${r.filmable ? 'for sale' : 'the page says pending or sold'}`)
    } else setReading(r ? `not read: ${r.reason}${'host' in r && r.host ? ` (${r.host})` : ''}. Paste the listing’s text instead.` : 'not read: the call failed')
  }

  async function write() {
    const id = Date.now()
    const run: Run = { id, sheet: { ...sheet, facts: { ...sheet.facts } }, ask: { ...ask, rooms: [...ask.rooms] }, tones: blankTones() }
    setRuns((r) => [run, ...r])
    const sent = { facts: run.sheet.facts, details: list(run.sheet.details).slice(0, 12).map((k) => k.slice(0, 40)), must_say: list(run.sheet.must_say).slice(0, 12).map((k) => k.slice(0, 40)), never_say: list(run.sheet.never_say).slice(0, 12).map((k) => k.slice(0, 40)) }
    const done: { tone: VideoTone; script: Script }[] = []
    // one tone after another, as an agent would: each new tone is checked against the ones before it
    for (const t of TONES) {
      setTone(id, t.key, { state: 'writing' })
      try {
        const result = await labWriteScript({ data: { sheet: sent, ask: { ...run.ask, tone: t.key }, others: done } })
        if (result.ok) done.push({ tone: t.key, script: result.script })
        setTone(id, t.key, { state: 'done', result })
      } catch (e) {
        setTone(id, t.key, { state: 'error', error: e instanceof Error ? e.message : 'failed' })
      }
    }
    refresh()
  }

  async function rate(run: Run, tone: VideoTone, rating: 'pick' | 'cut' | 'rewrite') {
    const t = run.tones[tone]
    const evalId = t.result?.ok ? t.result.eval_id : null
    if (!evalId) return
    setTone(run.id, tone, { rated: rating, saved: 'saving' })
    try {
      const res = await rateLabScript({ data: { eval_id: evalId, rating, notes: t.notes || undefined } })
      setTone(run.id, tone, { saved: res.ok ? 'saved' : 'failed' })
      if (res.ok) refresh()
    } catch { setTone(run.id, tone, { saved: 'failed' }) }
  }

  const pick = <T extends string | number>(label: string, value: T, options: readonly { key: T; name: string }[], set: (v: T) => void) => (
    <div>
      <label style={LABEL}>{label}</label>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        {options.map((o) => <button key={String(o.key)} type="button" className="fd-chip" aria-pressed={o.key === value} onClick={() => set(o.key)}>{o.name}</button>)}
      </div>
    </div>
  )

  if (filming) {
    return (
      <div className="sb rv rv-over">
        <div className="sb-phone">
          <div className="sb-top" />
          <RealtorFilm clipKey={clipKey(filming.script, filming.camera)} title={filming.facts.address} shots={filming.script.shots} camera={filming.camera} tone={filming.tone} shoot={filming.shoot} end={endCardFor(filming.facts)} marked onDone={() => setFilming(null)} onBack={() => setFilming(null)} />
        </div>
      </div>
    )
  }

  return (
    <div className="fd">
      <div className="fd-col" style={{ maxWidth: 940 }}>
        <h1 className="fd-h1">Realtors lab</h1>
        <p className="fd-muted" style={{ margin: 0 }}>
          Admin only. The realtor video scripts, before any agent sees one: start from a listing, pick the video, write it in all three tones, rate each script. Runs the real writer (two models, the checks, then a third model reads every draft against the fact sheet); nothing is counted. Use invented listings or public ones you are testing with.
        </p>
        {ledger && (
          <p style={{ margin: 0, fontSize: 13 }}>
            <b>{ledger.total}</b> scripts so far · pick {ledger.pick} · cut {ledger.cut} · rewrite {ledger.rewrite} · unrated {ledger.unrated}
            {TONES.map((t) => { const n = ledger.by_tone[t.key]; const all = n.pick + n.cut + n.rewrite; return all ? <span key={t.key} style={{ marginLeft: 10, color: '#8f898d' }}>{t.name}: {n.pick}/{all} picked</span> : null })}
            {Object.entries(ledger.by_version).map(([v, n]) => <span key={v} style={{ marginLeft: 10, color: '#8f898d' }}>{v}: {n.pick}/{n.pick + n.cut + n.rewrite} picked</span>)}
          </p>
        )}

        <section className="fd-post" style={{ gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={LABEL}>start from</span>
            {SAMPLES.map((s) => <button key={s.label} type="button" className="fd-chip" onClick={() => { setSheet(s.sheet); setAsk((a) => ({ ...a, story: s.ask.story ?? '', open_house: s.ask.open_house ?? '' })); setReading(null) }}>{s.label} (invented)</button>)}
          </div>
          <div>
            <label style={LABEL}>or read a listing: paste a link, or the listing’s text</label>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <input style={INPUT} value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://… or the text from the MLS sheet" />
              <button type="button" className="fd-chip" disabled={source.trim().length < 8} onClick={() => void read()}>read</button>
            </div>
            {reading && <p className="fd-muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>{reading}</p>}
          </div>
          <p style={{ ...LABEL, margin: 0 }}>the fact sheet (what an agent confirms; the script may use only this)</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            {FACT_FIELDS.filter((f) => f.key !== 'open_house').map((f) => (
              <div key={f.key} style={{ gridColumn: f.wide ? 'span 2' : undefined }}>
                <label style={{ fontSize: 12, color: '#8f898d' }}>{f.label}</label>
                <input style={INPUT} value={sheet.facts[f.key]} maxLength={f.max} onChange={(e) => setSheet({ ...sheet, facts: { ...sheet.facts, [f.key]: e.target.value } })} />
              </div>
            ))}
          </div>
          <div><label style={LABEL}>your videos can mention (comma-separated, 40 characters each)</label><input style={INPUT} value={sheet.details} onChange={(e) => setSheet({ ...sheet, details: e.target.value })} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div><label style={LABEL}>must say (comma-separated)</label><input style={INPUT} value={sheet.must_say} onChange={(e) => setSheet({ ...sheet, must_say: e.target.value })} /></div>
            <div><label style={LABEL}>never say (comma-separated)</label><input style={INPUT} value={sheet.never_say} onChange={(e) => setSheet({ ...sheet, never_say: e.target.value })} /></div>
          </div>

          {pick('the video', ask.shoot, SHOOTS.map((s) => ({ key: s.key, name: `${s.name} · ${lengthLabel(s.key, defaultLength(s.key), ask.rooms)}` })), (v) => setAsk({ ...ask, shoot: v, length: defaultLength(v), camera: cameraAllowed(v, ask.camera) ? ask.camera : 'me' }))}
          {pick('length', ask.length, shoot.lengths.map((l) => ({ key: l as Length, name: lengthLabel(ask.shoot, l as Length, ask.rooms) })), (v) => setAsk({ ...ask, length: v }))}
          {pick('who’s on camera', ask.camera, CAMERAS.filter((c) => cameraAllowed(ask.shoot, c.key)).map((c) => ({ key: c.key, name: c.name })), (v) => setAsk({ ...ask, camera: v }))}
          {ask.shoot === 'tour' && (
            <div>
              <label style={LABEL}>rooms to film · one shot each</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {roomsFor(kind).map((r) => <button key={r} type="button" className="fd-chip" aria-pressed={ask.rooms.includes(r)} onClick={() => setAsk({ ...ask, rooms: ask.rooms.includes(r) ? ask.rooms.filter((x) => x !== r) : ROOM_KEYS.filter((k) => k === r || ask.rooms.includes(k)) })}>{roomName(r, kind)}</button>)}
              </div>
            </div>
          )}
          <p className="fd-muted" style={{ margin: 0, fontSize: 12.5 }}>the shot list: {plan.map((p, i) => `${i + 1}. ${p.room ?? p.job.split(':')[0]}`).join(' · ')} ({plan[0]?.seconds} sec each)</p>
          <div><label style={LABEL}>“What do you tell buyers about this house?” (optional; the agent’s own words)</label><textarea rows={2} value={ask.story} maxLength={600} onChange={(e) => setAsk({ ...ask, story: e.target.value })} style={AREA} /></div>
          <div><label style={LABEL}>the open house: day and time, as the agent would type it (empty = the script says no day or time)</label><input style={INPUT} value={ask.open_house} maxLength={160} onChange={(e) => setAsk({ ...ask, open_house: e.target.value })} placeholder="Saturday 1 to 4" /></div>
          <div><button type="button" className="fd-chip" aria-pressed disabled={busy || sheet.facts.address.trim().length < 3} onClick={() => void write()}>{busy ? 'writing…' : 'write it in all three tones'}</button></div>
        </section>

        {runs.map((run) => (
          <section key={run.id} className="fd-post" style={{ gap: 14 }}>
            <p style={{ margin: 0, fontSize: 13 }}>
              <b>{run.sheet.facts.address}</b> · {shootByKey(run.ask.shoot)!.name} · {lengthLabel(run.ask.shoot, run.ask.length, run.ask.rooms)} · {CAMERAS.find((c) => c.key === run.ask.camera)!.name}
              {run.ask.story ? <> · “{run.ask.story}”</> : null}
            </p>
            {TONES.map((t) => {
              const tr = run.tones[t.key]
              const res = tr.result
              const failedRun = res && !res.ok && res.reason === 'failed' ? res.run : null
              const okRun = res?.ok ? res.run : null
              const shown = okRun ?? failedRun
              return (
                <div key={t.key} style={{ border: res?.ok ? '2px solid #c2185b' : '1px solid #e9d3dc', borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <p style={{ margin: 0, fontSize: 13 }}>
                    <b style={{ color: '#c2185b' }}>{toneName(t.key)}</b>
                    {tr.state === 'waiting' && <span className="fd-muted"> · waiting its turn</span>}
                    {tr.state === 'writing' && <span className="fd-muted"> · writing… (up to a minute)</span>}
                    {okRun && <span style={{ color: '#8f898d' }}> · what the agent would see · {(okRun.ms / 1000).toFixed(1)}s · read against the sheet by {okRun.judge ?? 'nobody'}{okRun.standard !== 'none' ? ` · the bar: ${okRun.standard === 'jokenet' ? 'your rated JokeNet lines' : 'the built-in list (JokeNet did not answer)'}` : ''}</span>}
                  </p>
                  {tr.error && <p style={{ margin: 0, color: '#b3261e' }}>{tr.error}</p>}
                  {res && !res.ok && res.reason === 'crisis' && <p style={{ margin: 0, color: '#b3261e' }}>The Guard stopped this: the agent’s words read as a crisis. An agent would see the fixed help block, no script.</p>}
                  {res && !res.ok && res.reason === 'bad_length' && <p style={{ margin: 0, color: '#b3261e' }}>This video is not made at that length.</p>}
                  {res && !res.ok && res.reason === 'bad_camera' && <p style={{ margin: 0, color: '#b3261e' }}>This video is read aloud, so “no voice” is not offered for it.</p>}
                  {res && !res.ok && res.reason === 'chips' && <p style={{ margin: 0, color: '#b3261e' }}>Not written. These describe people, not the property, so fair-housing rules do not allow them; an agent would be asked to change or remove them: {res.chips.map((c) => `“${c.chip}” (${c.word})`).join(', ')}</p>}
                  {failedRun && <p style={{ margin: 0, color: '#b3261e' }}>No draft passed. An agent would see “try again”. What was flagged is below.</p>}
                  {res?.ok && <ScriptRows script={res.script} unit={unitFor(run.ask.shoot)} />}
                  {res?.ok && <div><button type="button" className="fd-chip" onClick={() => setFilming({ script: res.script, camera: run.ask.camera, tone: t.key, shoot: run.ask.shoot, facts: run.sheet.facts })}>film this script on this phone</button></div>}
                  {okRun?.why && <p style={{ margin: 0, fontSize: 12.5, color: '#4e4549' }}>why this one: {okRun.why}</p>}
                  {okRun && okRun.overlap.length > 0 && <p style={{ margin: 0, fontSize: 12.5, color: '#4e4549' }}>same words as the other tones: {okRun.overlap.map((o) => `${toneName(o.tone)} ${Math.round(o.share * 100)}%`).join(' · ')} (over {Math.round(OVERLAP_MAX * 100)}% is rejected)</p>}
                  {shown && (shown.candidates.length > 0 || shown.lost.length > 0) && (
                    <details>
                      <summary style={{ fontSize: 12.5, color: '#8f898d', cursor: 'pointer' }}>every draft ({shown.candidates.length}) and what was flagged</summary>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
                        {shown.lost.map((l, i) => <p key={i} style={{ margin: 0, fontSize: 12.5, color: '#b3261e' }}>✕ no draft from {l}</p>)}
                        {shown.candidates.map((c, ci) => (
                          <div key={ci} style={{ borderTop: '1px solid #f1e4ea', paddingTop: 8 }}>
                            <p style={{ margin: 0, fontSize: 12.5, color: '#8f898d' }}>{ci === shown.winner ? <b style={{ color: '#c2185b' }}>shown · </b> : null}{c.model} · {(c.ms / 1000).toFixed(1)}s · {c.checks.length ? `${c.checks.length} flagged` : 'passed every check'}</p>
                            {c.checks.map((k, ki) => <p key={ki} style={{ margin: 0, fontSize: 12.5, color: '#b3261e' }}>✕ {k.where}: {k.rule}{k.line ? ` — “${k.line}”` : ''}</p>)}
                            {ci !== shown.winner && <ScriptRows script={c.script} quiet unit={unitFor(run.ask.shoot)} />}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  {res?.ok && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input style={{ ...INPUT, flex: '1 1 260px', width: 'auto' }} placeholder="notes: what was good, what was off" value={tr.notes} onChange={(e) => setTone(run.id, t.key, { notes: e.target.value })} />
                      {(['pick', 'cut', 'rewrite'] as const).map((r) => <button key={r} type="button" className="fd-chip" aria-pressed={tr.rated === r} disabled={!res.eval_id} onClick={() => void rate(run, t.key, r)}>{r}</button>)}
                      <span className="fd-muted" style={{ fontSize: 12.5 }}>{tr.saved === 'saving' ? 'saving…' : tr.saved === 'saved' ? 'saved' : tr.saved === 'failed' ? 'not saved' : !res.eval_id ? 'ratings table not set up yet (run the slice 2 database file)' : ''}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
