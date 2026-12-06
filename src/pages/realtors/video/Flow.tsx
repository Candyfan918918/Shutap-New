// Shutap for Realtors, the video product (Dec 5 2026, approved by Candy):
// the phone flow, slice 1. Paste the listing link → "Is this the listing?"
// (every fact can be changed) → sign up ("Sign in free to shoot your video",
// Candy, Dec 5: the wall leads to the video, not to saving) → the listing is saved.
//
// "No link yet" is a normal path: paste the listing's text, or type the
// basics. Status, the videos, the script, filming and the finished video
// come in later slices; until then the flow ends on a short "saved" screen.
// The whole page is dark behind the realtorsvideo flag (admins see it).
//
// What the agent typed before signing up is kept in this browser (the
// draft), so a Google or Apple round trip brings them back to where they
// were. Reuses the small-business screen styles (.sb-*).
import { useEffect, useRef, useState } from 'react'
import { useCurrentAlias } from '@/hooks/use-current-alias'
import { rememberReturnTo } from '@/lib/auth'
import { trackEvent } from '@/lib/tracking'
import { anonSessionId } from '@/pages/home/joke/jokeClient'
import { LoadingDots, SignInButtons, SignInLegal } from '@/components/signin/SignIn'
import { getMyListing, readListingSheet, saveMyListing, type ReadListingSheetResult } from '@/lib/realtors-video.functions'
import { CHIP_MAX, DETAILS_MAX, EMPTY_FACTS, FACT_FIELDS, SAY_MAX, type FactKey, type Facts } from '@/lib/realtors/video/facts'
import { lengthLabel, type Length, type SaleStatus, type ShootKey } from '@/lib/realtors/video/shoots'
import { cameraTestScript, clipKey, endCardFor } from '@/lib/realtors/video/film'
import { RealtorFilm } from './Film'
import '@/pages/smallbusiness/smallbusiness.css'
import './video.css'

export const RV_PATH = '/realtors/video'

type Step = 'link' | 'paste' | 'sheet' | 'signin' | 'saved' | 'film'
const BACK: Partial<Record<Step, Step>> = { paste: 'link', sheet: 'link', signin: 'sheet', saved: 'sheet' }

/** The camera test on the holding screen (slice 3, admin only): the three
 *  sizes a video comes in, filmed with stand-in lines until the script
 *  screens are built. Removed when the real flow reaches the camera. */
const CAMERA_TESTS: { shoot: ShootKey; length: Length }[] = [{ shoot: 'reveal', length: 15 }, { shoot: 'invite', length: 30 }, { shoot: 'tour', length: 60 }, { shoot: 'rundown', length: 60 }]

type Draft = {
  step: Step
  link: string
  source: 'link' | 'pasted' | 'typed'
  url: string | null
  host: string | null
  facts: Facts
  details: string[]
  /** the chips Shutap offered from the listing's own words (for tracking what gets removed) */
  offered: string[]
  must_say: string[]
  never_say: string[]
  status: SaleStatus
  filmable: boolean
  /** the listing gave an open-house time, so the sheet shows it to be checked */
  open_read: boolean
  /** set once the listing is saved to the account */
  id: string | null
}
const EMPTY: Draft = { step: 'link', link: '', source: 'typed', url: null, host: null, facts: EMPTY_FACTS, details: [], offered: [], must_say: [], never_say: [], status: 'listed', filmable: true, open_read: false, id: null }
const DRAFT_KEY = 'shutap_rv_draft'

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const d = JSON.parse(raw) as Partial<Draft>
      return { ...EMPTY, ...d, facts: { ...EMPTY_FACTS, ...(d.facts ?? {}) } }
    }
  } catch { /* a draft is a convenience, never required */ }
  return EMPTY
}

const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'realtors', surface: 'video', ...props }) }

/** What the screen says when a read does not give a sheet. Each one leads to
 *  pasting the text or typing it in. */
function whyNot(r: Extract<ReadListingSheetResult, { ok: false }>, via: 'link' | 'pasted'): string {
  const site = r.host ? r.host.replace(/\.(com|org|net)$/, '').replace(/^./, (c) => c.toUpperCase()) : 'That site'
  switch (r.reason) {
    case 'bad_link': return 'That doesn’t look like a link. Paste the listing’s text here instead, or type the basics.'
    case 'blocked': return `${site} didn’t let us read that page. Paste the listing’s text here instead, or type the basics.`
    case 'slow_down': return 'That’s a lot of links for one day. Paste the listing’s text here instead, or type the basics.'
    case 'not_set_up': return 'Not set up yet: the realtor video database file has not been run.'
    case 'off': return 'This isn’t open yet.'
    case 'unavailable': return 'We couldn’t read links just now. Paste the listing’s text here instead, or type the basics.'
    default: return via === 'pasted' ? 'We couldn’t find a listing in that text. Paste more of it (price, beds, baths, the description), or type the basics.' : 'We couldn’t find a listing on that page. Paste the listing’s text here instead, or type the basics.'
  }
}

type ChipGroup = 'details' | 'must_say' | 'never_say'
const GROUPS: { key: ChipGroup; title: string; hint: string; add: string; max: number }[] = [
  { key: 'details', title: 'Your videos can mention', hint: 'What stands out about this home? The kitchen, the yard, the view.', add: 'Add a detail your videos can mention', max: DETAILS_MAX },
  { key: 'must_say', title: 'Must say', hint: 'Anything every video has to say.', add: 'Add something every video must say', max: SAY_MAX },
  { key: 'never_say', title: 'Never say', hint: 'Anything no video may say.', add: 'Add something no video may say', max: SAY_MAX },
]

export function RealtorsVideoFlow() {
  const { userId, ready } = useCurrentAlias()
  const [d, setD] = useState<Draft>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [chip, setChip] = useState<Record<ChipGroup, string>>({ details: '', must_say: '', never_say: '' })
  const edited = useRef(new Set<string>())
  const saving = useRef(false)
  const [test, setTest] = useState<{ shoot: ShootKey; length: Length } | null>(null)

  const step = d.step
  const go = (s: Step, keepNote = false) => { if (!keepNote) setNote(null); setD((x) => ({ ...x, step: s })); ev('rv_step', { step: s }); try { window.scrollTo({ top: 0 }) } catch { /* noop */ } }
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  // the draft comes back after a sign-in round trip, and is saved as it changes
  // the camera is never where a visit starts: a draft left on it reopens the holding screen
  useEffect(() => { const was = readDraft(); setD(was.step === 'film' ? { ...was, step: 'saved' } : was); setLoaded(true); ev('rv_open') }, [])
  useEffect(() => { if (loaded) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) } catch { /* noop */ } } }, [d, loaded])

  // signed in on another phone, nothing started here: the last listing comes back
  useEffect(() => {
    if (!loaded || !ready || !userId) return
    if (d.step !== 'link' || d.link || d.facts.address) return
    let gone = false
    void getMyListing({ data: {} }).then((r) => {
      if (gone || !r.listing) return
      const l = r.listing
      setD((x) => (x.step !== 'link' || x.link || x.facts.address ? x : { ...x, step: 'saved', source: l.source, url: l.url, link: l.url ?? '', facts: l.facts, details: l.details, offered: [], must_say: l.must_say, never_say: l.never_say, status: l.status, open_read: !!l.facts.open_house, id: l.id }))
    }).catch(() => {})
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ready, userId])

  // back from Google or Apple on the sign-up screen: save what was confirmed
  useEffect(() => {
    if (loaded && ready && userId && step === 'signin') void save()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ready, userId, step])

  function take(r: Extract<ReadListingSheetResult, { ok: true }>) {
    edited.current = new Set()
    setD((x) => ({ ...x, step: 'sheet', source: r.source, url: r.url, host: r.host, facts: { ...EMPTY_FACTS, ...r.facts }, details: r.details, offered: r.details, must_say: [], never_say: [], status: r.status, filmable: r.filmable, open_read: !!r.facts.open_house, id: null }))
    setNote(null)
    ev('rv_step', { step: 'sheet' })
    try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
  }

  async function read(via: 'link' | 'pasted') {
    const input = via === 'link' ? { url: d.link.trim() } : { text: pasted.trim() }
    ev('rv_read_tap', { via })
    setBusy(via === 'link' ? 'Reading your listing' : 'Reading the text')
    const r = await readListingSheet({ data: { ...input, anon_session_id: anonSessionId() } }).catch(() => null)
    setBusy(null)
    if (!r) { ev('rv_read_result', { via, ok: false, reason: 'failed' }); setNote('That didn’t go through. Check your connection and try again.'); return }
    ev('rv_read_result', r.ok ? { via, ok: true, host: r.host, details: r.details.length, status: r.status, filmable: r.filmable } : { via, ok: false, reason: r.reason, host: r.host ?? null })
    if (r.ok) { take(r); return }
    setNote(whyNot(r, via))
    if (via === 'link' && r.reason !== 'off' && r.reason !== 'not_set_up') go('paste', true)
  }

  function typeItIn() {
    ev('rv_type_it_in', { from: step })
    edited.current = new Set()
    setD((x) => ({ ...x, step: 'sheet', source: 'typed', url: null, host: null, facts: EMPTY_FACTS, details: [], offered: [], must_say: [], never_say: [], status: 'listed', filmable: true, open_read: false, id: null }))
    setNote(null)
    ev('rv_step', { step: 'sheet' })
  }

  function setFact(key: FactKey, value: string) {
    if (!edited.current.has(key)) { edited.current.add(key); ev('rv_fact_edit', { field: key, source: d.source }) }
    setD((x) => ({ ...x, facts: { ...x.facts, [key]: value } }))
  }

  function addChip(group: ChipGroup, max: number) {
    const v = chip[group].replace(/\s+/g, ' ').trim().slice(0, CHIP_MAX)
    if (!v) return
    setChip((c) => ({ ...c, [group]: '' }))
    if (d[group].length >= max || d[group].some((x) => x.toLowerCase() === v.toLowerCase())) return
    patch({ [group]: [...d[group], v] } as Partial<Draft>)
    ev('rv_chip_add', { group })
  }
  function removeChip(group: ChipGroup, v: string) {
    patch({ [group]: d[group].filter((x) => x !== v) } as Partial<Draft>)
    ev('rv_chip_remove', { group, offered: group === 'details' && d.offered.includes(v) })
  }

  async function save() {
    if (saving.current) return
    saving.current = true
    setBusy('Saving your listing')
    const r = await saveMyListing({ data: { listing: { ...(d.id ? { id: d.id } : {}), source: d.source, url: d.url, facts: d.facts, details: d.details, must_say: d.must_say, never_say: d.never_say, status: d.status } } }).catch(() => null)
    saving.current = false
    setBusy(null)
    if (r?.ok) {
      const l = r.listing
      setD((x) => ({ ...x, step: 'saved', id: l.id, facts: l.facts, details: l.details, must_say: l.must_say, never_say: l.never_say }))
      setNote(null)
      ev('rv_saved', { source: d.source })
      return
    }
    ev('rv_save_failed', { reason: r ? r.reason : 'failed' })
    setD((x) => ({ ...x, step: 'sheet' }))
    setNote(r?.reason === 'no_address' ? 'Add the address first.' : r?.reason === 'not_set_up' ? 'Not set up yet: the realtor video database file has not been run.' : r?.reason === 'off' ? 'This isn’t open yet.' : 'That didn’t save. Try again.')
  }

  function confirm() {
    ev('rv_confirm', { source: d.source, facts: FACT_FIELDS.filter((f) => d.facts[f.key].trim()).length, edited: edited.current.size, details: d.details.length, must_say: d.must_say.length, never_say: d.never_say.length, signed_in: !!userId })
    if (userId) void save()
    else go('signin')
  }

  function startOver() {
    ev('rv_another')
    setPasted('')
    edited.current = new Set()
    setD({ ...EMPTY })
    setNote(null)
  }

  const back = BACK[step]
  const testScript = step === 'film' && test ? cameraTestScript(d.facts, { ...test, rooms: [], tone: 'trust', camera: 'me' }) : null
  const hasAddress = d.facts.address.trim().length >= 3
  const summary = [d.facts.price, d.facts.beds && `${d.facts.beds} bd`, d.facts.baths && `${d.facts.baths} ba`].filter(Boolean).join(' · ')
  // an open-house time shows when the listing gave one, to be checked like every
  // other fact; otherwise it is asked with the open-house videos (a later slice)
  const fields = FACT_FIELDS.filter((f) => f.key !== 'open_house' || d.open_read)

  return (
    <div className="sb rv">
      <div className="sb-phone">
        <div className="sb-top">
          {back && !busy ? (
            <button type="button" className="sb-back" aria-label="Back" onClick={() => go(back)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          ) : <span />}
        </div>

        {testScript ? (
          <RealtorFilm
            clipKey={clipKey(testScript, 'me')} title={d.facts.address} shots={testScript.shots} camera="me" tone="trust" shoot={test?.shoot} end={endCardFor(d.facts)} marked
            onMade={(v) => ev('rv_camera_test_made', { shots: v.shots, seconds: v.seconds, ext: v.ext })}
            onDone={() => { setTest(null); go('saved') }} onBack={() => { setTest(null); go('saved') }}
          />
        ) : busy || !loaded ? (
          <div className="sb-screen"><div className="sb-mid" style={{ alignItems: 'center' }}><LoadingDots label={busy ?? 'Loading'} />{busy && <p className="sb-small">{busy}</p>}</div></div>
        ) : step === 'link' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Paste <b>your listing link</b></h1><p className="sb-sub">Zillow, Redfin, Realtor.com or your brokerage page.</p></div>
            <form className="sb-mid" onSubmit={(e) => { e.preventDefault(); if (d.link.trim().length >= 8) void read('link') }}>
              <label className="sb-label">Listing link
                <input className="sb-input" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={d.link} maxLength={2000} placeholder="https://" onChange={(e) => patch({ link: e.target.value })} />
              </label>
              {note ? <p className="rv-warn" role="status">{note}</p> : (
                <div className="rv-tip">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3" /><path d="M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
                  <p>In the Zillow or Redfin app, tap <b>Share</b>, then <b>Copy link</b>, and paste it here.</p>
                </div>
              )}
              <button type="submit" hidden />
            </form>
            <div className="sb-foot">
              <button type="button" className="sb-btn" disabled={d.link.trim().length < 8} onClick={() => void read('link')}>Read my listing</button>
              <button type="button" className="sb-quiet" onClick={() => { ev('rv_no_link'); go('paste') }}>No link yet? Paste the text or type it in</button>
            </div>
          </div>
        ) : step === 'paste' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Paste <b>the listing’s text</b></h1><p className="sb-sub">{note ?? 'From your MLS sheet or the listing page: the price, beds, baths and the description.'}</p></div>
            <div className="sb-mid top">
              <textarea className="sb-input rv-paste" value={pasted} maxLength={12000} rows={9} placeholder="Paste it here" aria-label="The listing’s text" onChange={(e) => setPasted(e.target.value)} />
            </div>
            <div className="sb-foot">
              <button type="button" className="sb-btn" disabled={pasted.trim().length < 40} onClick={() => void read('pasted')}>Read this text</button>
              <button type="button" className="sb-quiet" onClick={typeItIn}>I’ll type the basics</button>
            </div>
          </div>
        ) : step === 'sheet' ? (
          <div className="sb-screen">
            <div className="sb-head">
              <h1 className="sb-h1">Is this <b>the listing?</b></h1>
              <p className="sb-sub">{d.source === 'typed' ? 'Type what you know. Your script uses only what’s here.' : 'Tap any box to change it. Your script uses only what’s here.'}</p>
            </div>
            <div className="sb-mid top rv-sheet">
              {note && <p className="rv-warn" role="status">{note}</p>}
              {!d.filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
              {d.source !== 'typed' && <p className="rv-from">{d.source === 'link' && d.host ? `Read from ${d.host}` : 'Read from the text you pasted'}</p>}
              <div className="rv-grid">
                {fields.map((f) => (
                  <label key={f.key} className={`sb-label${f.wide ? ' wide' : ''}`}>{f.label}
                    {f.key === 'schools'
                      ? <textarea className="sb-input" rows={2} value={d.facts[f.key]} maxLength={f.max} onChange={(e) => setFact(f.key, e.target.value)} />
                      : <input className="sb-input" type="text" value={d.facts[f.key]} maxLength={f.max} autoComplete={f.key === 'address' ? 'street-address' : 'off'} inputMode={f.key === 'beds' || f.key === 'baths' || f.key === 'year' ? 'decimal' : 'text'} onChange={(e) => setFact(f.key, e.target.value)} />}
                  </label>
                ))}
              </div>
              {GROUPS.map((g) => (
                <section key={g.key} className="rv-group">
                  <p className="sb-small">{g.title}</p>
                  {g.key === 'details' && d.offered.some((o) => d.details.includes(o)) && <p className="sb-note" style={{ textAlign: 'left' }}>From the listing’s own words. Tap any that are wrong to remove them.</p>}
                  <div className="sb-pills">
                    {d[g.key].map((k) => <button key={k} type="button" className="sb-pill" style={{ minHeight: 40, fontSize: 14 }} aria-label={`Remove ${k}`} onClick={() => removeChip(g.key, k)}>{k}<span aria-hidden style={{ color: '#8a8490', fontSize: 17 }}>×</span></button>)}
                    {!d[g.key].length && <p className="sb-note" style={{ textAlign: 'left' }}>{g.hint}</p>}
                  </div>
                  <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); addChip(g.key, g.max) }}>
                    <input className="sb-input" style={{ fontSize: 16, padding: '12px 16px' }} value={chip[g.key]} maxLength={CHIP_MAX} placeholder="Add your own" aria-label={g.add} onChange={(e) => setChip((c) => ({ ...c, [g.key]: e.target.value }))} />
                    <button type="submit" className="sb-white" style={{ background: '#1d1a22', color: '#fff', minHeight: 48 }} disabled={d[g.key].length >= g.max}>Add</button>
                  </form>
                </section>
              ))}
            </div>
            <div className="sb-foot rv-foot">
              <button type="button" className="sb-btn" disabled={!hasAddress} onClick={confirm}>Yes, that’s it</button>
              {!hasAddress && <p className="sb-note">Add the address to go on.</p>}
            </div>
          </div>
        ) : step === 'signin' ? (
          <div className="sb-screen">
            <div className="sb-si-top">
              <div className="sb-si-biz">
                <span className="pic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /></svg></span>
                <span className="who"><b>{d.facts.address || 'Your listing'}</b><span>{summary || 'Ready for its first video'}</span></span>
                <span className="ok" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              </div>
            </div>
            <div className="sb-sheet sb-si-sheet">
              <p className="sb-eyebrow">FIRST 3 VIDEOS FREE</p>
              <h1 className="sb-h1">Sign in free to <b>shoot your video</b></h1>
              <div className="sb-si-in"><SignInButtons where="realtors_video" onBefore={() => rememberReturnTo(RV_PATH)} onSignedIn={() => void save()} /></div>
              <ul className="sb-si-trust">
                <li><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19" /><path d="M4 20L20 4" /></svg>No card needed</li>
                <li><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>Your listing facts are kept for next time</li>
              </ul>
              <SignInLegal />
            </div>
          </div>
        ) : (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Your listing <b>is saved</b></h1><p className="sb-sub">Picking the status and your video comes next. That part isn’t built yet.</p></div>
            <div className="sb-mid">
              <div className="sb-card" style={{ cursor: 'default' }}>
                <b style={{ fontSize: 19 }}>{d.facts.address}</b>
                <span>{[summary, d.facts.city].filter(Boolean).join(' · ') || 'No price, beds or baths yet'}</span>
                {d.details.length > 0 && <span>Can mention: {d.details.join(', ')}</span>}
                {d.must_say.length > 0 && <span>Must say: {d.must_say.join(', ')}</span>}
                {d.never_say.length > 0 && <span>Never say: {d.never_say.join(', ')}</span>}
              </div>
              <div className="rv-test">
                <p className="sb-small">Camera test</p>
                <p className="sb-note" style={{ textAlign: 'left' }}>Film with stand-in lines to try the camera. Each shot is kept on this phone as you go.</p>
                {CAMERA_TESTS.map((t) => <button key={t.shoot} type="button" className="sb-white" onClick={() => { ev('rv_camera_test', t); setTest(t); go('film') }}>{t.shoot === 'rundown' ? 'Teleprompter · ' : 'Film '}{lengthLabel(t.shoot, t.length)}</button>)}
              </div>
            </div>
            <div className="sb-foot">
              <button type="button" className="sb-btn" onClick={() => go('sheet')}>Change the facts</button>
              <button type="button" className="sb-quiet" onClick={startOver}>Read another listing</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
