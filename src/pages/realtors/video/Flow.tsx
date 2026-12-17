// Shutap for Realtors, the video product (Dec 5 2026, approved by Candy):
// the phone flow. Paste the listing link → "Is this the listing?" (every
// fact can be changed) → sign up ("Sign in free to shoot your video") →
// "What's the listing's status?" → "Pick your video" → "Make it yours" (tone,
// length, who's on camera, the rooms for a tour) → "What do you tell buyers
// about this house?" → the script, shot by shot (Funnier, Edit, Lock) → the
// camera (Film.tsx) → the finished video, saved to the phone and kept 30
// days in My creations.
//
// "No link yet" is a normal path: paste the listing's text, or type the
// basics. A returning agent starts on their listing board (slice 5): the
// listing, the videos made and next for its status, "Refresh facts", where the
// plan stands, their other listings.
// The whole page is dark behind the realtorsvideo flag (admins see it).
//
// What the agent typed before signing up is kept in this browser (the
// draft), so a Google or Apple round trip brings them back to where they
// were. Reuses the small-business screen styles (.sb-*).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useCurrentAlias } from '@/hooks/use-current-alias'
import { rememberReturnTo } from '@/lib/auth'
import { trackEvent } from '@/lib/tracking'
import { supabase } from '@/integrations/supabase/client'
import { anonSessionId } from '@/pages/home/joke/jokeClient'
import { LoadingDots, SignInButtons, SignInLegal } from '@/components/signin/SignIn'
import {
  deleteMyRealtorVideo, getMyBoard, getMyRealtorCreations, getMyRealtorHome, keepMyScriptLine, lockMyScriptLine, markMyRealtorVideo, readListingSheet, readyToFilm, realtorVideoStored, realtorVideoUploadLink,
  recordMyRealtorVideo, refreshMyListing, saveMyAgentCard, saveMyListing, setMyListingStatus, touchMyScriptLine, writeMyScript, claimQuickScript, writeGuestQuickScript, type GuestQuickScript, type MyBoard, type MyScript, type ReadListingSheetResult, type RealtorCreation,
} from '@/lib/realtors-video.functions'
import { CHIP_MAX, DETAILS_MAX, EMPTY_FACTS, FACT_FIELDS, SAY_MAX, type FactKey, type Facts } from '@/lib/realtors/video/facts'
import { CAMERAS, ROOM_KEYS, STATUSES, TONES, cameraAllowed, defaultLength, lengthLabel, propertyKind, roomName, roomsFor, shootByKey, shootsFor, unitFor, type Length, type RoomKey, type SaleStatus, type ShootKey, type VideoCamera, type VideoTone } from '@/lib/realtors/video/shoots'
import { cameraTestScript, clipKey } from '@/lib/realtors/video/film'
import { boardRows, changesLine, madeElsewhere, mergeRefresh } from '@/lib/realtors/video/board'
import { SAMPLE_LINK, SAMPLE_WORDS, isSampleUrl } from '@/lib/realtors/video/sample'
import { AGENT_FIELDS, EMPTY_AGENT, endCard, hasCard, videoTitle, videosLeftLine, withEdits, type AgentCard, type RealtorUsage } from '@/lib/realtors/video/plan'
import { PLANS, usd } from '@/lib/pricing'
import { fileName, give } from '@/pages/smallbusiness/Film'
import { RealtorFilm, type MadeVideo } from './Film'
import { CAMERA_LINES, SHOOT_LINES, STATUS_LINES, TONE_LINES } from '@/lib/realtors/video/words'
import { RealtorsDesk, isDesk } from './Desk'
import { Welcome } from './Welcome'
import { useDictation } from './dictate'
import { ctaWords } from '@/lib/ads/ctaTest'
import { getFlags } from '@/lib/flags.functions'
import { QUICK_EVENTS, quickShootSeen } from '@/lib/quickshoot'
import { quickPick } from '@/lib/realtors/video/quick'
import { CustomRow } from '@/components/quick/CustomRow'
import '@/pages/smallbusiness/smallbusiness.css'
import './video.css'

export const RV_PATH = '/realtors'

type Step = 'welcome' | 'link' | 'paste' | 'sheet' | 'signin' | 'gfilm' | 'custom' | 'board' | 'status' | 'video' | 'how' | 'story' | 'script' | 'agent' | 'film' | 'creations' | 'limit' | 'crisis'
const BACK: Partial<Record<Step, Step>> = { custom: 'board', link: 'welcome', paste: 'link', sheet: 'link', signin: 'sheet', status: 'board', video: 'board', how: 'video', story: 'how', script: 'story', agent: 'script', creations: 'board', limit: 'board' }
/** The screens that need an account and a saved listing. */
const AFTER_SIGNIN: Step[] = ['custom', 'board', 'status', 'video', 'how', 'story', 'script', 'agent', 'film', 'creations', 'limit', 'crisis']
/** The screens that need a script. */
const NEEDS_SCRIPT: Step[] = ['script', 'agent', 'film']

/** The camera test (admin only): the sizes a video comes in, filmed with
 *  stand-in lines, for trying the camera without waiting for a script. */
const CAMERA_TESTS: { shoot: ShootKey; length: Length }[] = [{ shoot: 'reveal', length: 15 }, { shoot: 'invite', length: 30 }, { shoot: 'tour', length: 60 }, { shoot: 'rundown', length: 60 }]

type Draft = {
  step: Step
  link: string
  source: 'link' | 'pasted' | 'typed'
  url: string | null
  host: string | null
  /** the site the agent's link is on, when the listing was read from another site instead */
  insteadOf?: string | null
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
  /** the video being made: what the agent picked */
  shoot: ShootKey | null
  length: Length
  tone: VideoTone
  camera: VideoCamera
  rooms: RoomKey[]
  story: string
  /** the script on screen, once written */
  script_id: string | null
  /** the paid end-card details were offered and put off: asked once */
  card_asked: boolean
  /** "Yes. Shoot now" was tapped on the fact sheet: once the listing is saved, go straight to the camera (kept in the draft so a Google or Apple round trip remembers it) */
  quick?: boolean
  /** this script came from "Shoot now": the camera opens itself and "Before you film" sits over the first shot */
  quick_film?: boolean
  /** "Shoot now" before sign-up (Candy, Dec 16 2026: "after the shoot is done, sign in to download"): the script written for this visitor, signed by the server. `claimed` once they signed in and it was kept under their account. */
  guest?: (GuestQuickScript & { claimed?: boolean }) | null
  /** the address that script was written for: the same home asked again gets the same script, and the shots filmed for it */
  guest_for?: string
  /** "Yes. Customize first" (Dec 16 2026): once the listing is saved, the one-screen menu instead of status, video, "make it yours" and the buyers question; cleared once the video is filmed */
  custom?: boolean
}
const EMPTY: Draft = { step: 'welcome', link: '', source: 'typed', url: null, host: null, facts: EMPTY_FACTS, details: [], offered: [], must_say: [], never_say: [], status: 'listed', filmable: true, open_read: false, id: null, shoot: null, length: 15, tone: 'funny', camera: 'me', rooms: [...ROOM_KEYS], story: '', script_id: null, card_asked: false }
const DRAFT_KEY = 'shutap_rv_draft'
const STEPS = new Set<string>(['welcome', 'link', 'paste', 'sheet', 'signin', 'gfilm', ...AFTER_SIGNIN])

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw) {
      const d = JSON.parse(raw) as Partial<Draft> & { step?: string }
      const out: Draft = { ...EMPTY, ...d, facts: { ...EMPTY_FACTS, ...(d.facts ?? {}) }, rooms: Array.isArray(d.rooms) ? d.rooms : [...ROOM_KEYS] }
      // a draft from before the flow had these screens ('saved', 'done'), or one this build does not know
      if (!STEPS.has(out.step)) out.step = out.id ? 'board' : 'welcome'
      return out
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
    case 'not_set_up': return NOT_SET_UP
    case 'off': return 'This isn’t open yet.'
    case 'unavailable': return 'We couldn’t read links just now. Paste the listing’s text here instead, or type the basics.'
    default: return via === 'pasted' ? 'We couldn’t find a listing in that text. Paste more of it (price, beds, baths, the description), or type the basics.' : 'We couldn’t find a listing on that page. Paste the listing’s text here instead, or type the basics.'
  }
}
const NOT_SET_UP = 'Not set up yet: the realtor video database files have not all been run.'

type ChipGroup = 'details' | 'must_say' | 'never_say'
const GROUPS: { key: ChipGroup; title: string; hint: string; add: string; max: number }[] = [
  { key: 'details', title: 'Your videos can mention', hint: 'What stands out about this home? The kitchen, the yard, the view.', add: 'Add a detail your videos can mention', max: DETAILS_MAX },
  { key: 'must_say', title: 'Must say', hint: 'Anything every video has to say.', add: 'Add something every video must say', max: SAY_MAX },
  { key: 'never_say', title: 'Never say', hint: 'Anything no video may say.', add: 'Add something no video may say', max: SAY_MAX },
]

/** The videos that can say when the open house is. */
const SAYS_WHEN: ShootKey[] = ['invite', 'moment', 'doors', 'alert']

const WRITING = 'Writing your script'
const WAIT_STEPS = ['Reading your fact sheet', 'Two writers are drafting your script', 'Checking every line against your sheet', 'A third reader looks for anything made up']
/** A first guess (no real script had been timed when this was built). */
const WAIT_SECONDS = 45

/** The wait for the script: what is happening now and a bar that moves. The
 *  bar is an estimate from the clock and never reaches the end before the
 *  script does. */
function ScriptWait() {
  const [s, setS] = useState(0)
  useEffect(() => { const t0 = Date.now(); const id = window.setInterval(() => setS((Date.now() - t0) / 1000), 250); return () => window.clearInterval(id) }, [])
  const part = Math.min(0.94, 1 - Math.exp(-s / (WAIT_SECONDS / 2.6)))
  const at = Math.min(WAIT_STEPS.length - 1, Math.floor((s / WAIT_SECONDS) * WAIT_STEPS.length))
  return (
    <div className="sb-screen">
      <div className="sb-head"><h1 className="sb-h1">Writing <b>your script</b></h1><p className="sb-sub">{s < WAIT_SECONDS * 1.5 ? 'This can take up to a minute. Keep this screen open.' : 'Taking longer than usual. Still working, keep this screen open.'}</p></div>
      <div className="sb-mid">
        <div className="sb-waitbar" role="progressbar" aria-label="Writing your script" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></div>
        <ol className="sb-waitsteps">{WAIT_STEPS.map((w, i) => <li key={w} className={i < at ? 'done' : i === at ? 'on' : ''}>{w}</li>)}</ol>
        <p className="sb-note" aria-live="off">{Math.floor(s)} seconds</p>
      </div>
    </div>
  )
}

/** A headshot or a logo from the phone, made small enough to keep. A photo
 *  is cut to its middle square; a logo (a PNG, which may have see-through
 *  edges) is kept whole. */
async function smallPhoto(file: File): Promise<string | null> {
  try {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    await img.decode()
    const whole = file.type === 'image/png'
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sw = whole ? img.naturalWidth : side
    const sh = whole ? img.naturalHeight : side
    const k = Math.min(1, 320 / Math.max(sw, sh))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(sw * k))
    c.height = Math.max(1, Math.round(sh * k))
    const x = c.getContext('2d')!
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height)
    URL.revokeObjectURL(url)
    let out = whole ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86)
    if (out.length > 200_000) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', 0.8) }
    return out.length <= 200_000 ? out : null
  } catch { return null }
}

export function RealtorsVideoFlow({ onStep, startRequest = 0 }: { /** told which screen is showing ('desk' for the computer page), so the page shows its information only under the first one */ onStep?: (at: string) => void; /** goes up by one each time a button lower on the page is tapped: open the first step */ startRequest?: number } = {}) {
  // a computer gets the page that explains it and a code to scan (admins may carry on).
  // The flow only ever mounts in the browser, so it can tell on its first paint.
  const [desk, setDesk] = useState<boolean>(() => isDesk())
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
  // the account: where the plan stands, the end-card details, the script on screen
  const [usage, setUsage] = useState<RealtorUsage | null>(null)
  const [agent, setAgent] = useState<AgentCard | null>(null)
  const [paid, setPaid] = useState(false)
  const [admin, setAdmin] = useState(false)
  const [home, setHome] = useState(false)
  const [script, setScript] = useState<MyScript | null>(null)
  const [openTime, setOpenTime] = useState('')
  // the script screen
  const [li, setLi] = useState(0)
  const [editing, setEditing] = useState<{ line: string; text: string } | null>(null)
  const [options, setOptions] = useState<string[] | null>(null)
  const [tried, setTried] = useState<string[]>([])
  const [working, setWorking] = useState<number | null>(null)
  // the finished video
  const [made, setMade] = useState(false)
  const video = useRef<Promise<string | null> | null>(null)
  const [card, setCard] = useState<AgentCard>(EMPTY_AGENT)
  const [cardFrom, setCardFrom] = useState<Step>('status')
  const [creations, setCreations] = useState<RealtorCreation[] | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [askDelete, setAskDelete] = useState<string | null>(null)
  // the listing board
  const [board, setBoard] = useState<MyBoard | null>(null)
  const [good, setGood] = useState<string | null>(null)
  // the shorter first video (Dec 16 2026): dark behind the quickshoot flag, admins see it
  const [flagOn, setFlagOn] = useState(false)
  useEffect(() => { let gone = false; void getFlags().then((f) => { if (!gone) setFlagOn(!!f?.quickshoot) }).catch(() => {}); return () => { gone = true } }, [])
  // ?quick=1 shows it in this browser tab while it is dark, so the founder can test it signed out
  const [preview, setPreview] = useState(false)
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search)
      if ((q.get('quick') ?? '').replace(/^"|"$/g, '') === '1') sessionStorage.setItem('shutap_quick', '1')
      setPreview(sessionStorage.getItem('shutap_quick') === '1')
    } catch { /* a preview is a convenience */ }
  }, [])
  const quick = quickShootSeen({ quickshoot: flagOn }, admin) || preview
  // sign in to save: the sheet over the finished video, and the video made before signing in
  const [askSign, setAskSign] = useState(false)
  const [claimNote, setClaimNote] = useState<string | null>(null)
  const claiming = useRef(false)
  const guestMade = useRef<MadeVideo | null>(null)
  /** the guest's script once it is kept under the account: read by the camera's callbacks, which may come from before it was */
  const claimedScript = useRef<MyScript | null>(null)
  const stepNow = useRef<Step>('welcome')

  const step = d.step
  stepNow.current = step
  useEffect(() => { onStep?.(desk ? 'desk' : step) }, [desk, step, onStep])
  const go = (s: Step, keepNote = false) => { if (!keepNote) setNote(null); if (s !== 'board') setGood(null); setD((x) => ({ ...x, step: s })); ev('rv_step', { step: s }); try { window.scrollTo({ top: 0 }) } catch { /* noop */ } }
  // a start button lower on the page: open the first step, never back to the top (Dec 9 2026)
  useEffect(() => {
    if (!startRequest) return
    setD((x) => (x.step === 'welcome' ? { ...x, step: 'link' } : x))
    ev('rv_step', { step: 'link' })
    try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
  }, [startRequest])
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  // the draft comes back after a sign-in round trip, and is saved as it changes
  const prefill = useRef<{ url: string; text: boolean; sample?: boolean } | null>(null)
  // the camera is never where a visit starts: a draft left on it reopens the script
  useEffect(() => {
    let was = readDraft()
    if (was.step === 'film') was = { ...was, step: 'script' }
    // a guest's video already kept under the account is an ordinary script from here on
    if (was.step === 'gfilm' && (was.guest?.claimed || !was.guest)) was = { ...was, step: was.guest?.claimed && was.script_id ? 'script' : was.facts.address ? 'sheet' : 'welcome', guest: null }
    // from a guide's paste box: ?url= comes in already typed, ?text=1 opens
    // "paste the text". Read once (the address is cleaned right after), kept
    // in a ref so a second run of this effect still has it.
    if (!prefill.current) {
      prefill.current = { url: '', text: false }
      try {
        const q = new URLSearchParams(window.location.search)
        // the router writes text=1 as text="1"
        const bare = (k: string) => (q.get(k) ?? '').trim().replace(/^"|"$/g, '')
        const url = bare('url').slice(0, 2000)
        const text = bare('text') === '1'
        // ?sample=1 opens the sample listing: the first screen's own link before the flow mounts, and a link to share
        if (bare('sample') === '1') {
          prefill.current = { url: '', text: false, sample: true }
          q.delete('sample')
          const rest = q.toString()
          window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash)
        } else if (q.has('url') || q.has('text')) {
          if (/^https?:\/\//i.test(url) || text) { prefill.current = { url: text ? '' : url, text }; ev('rv_prefilled', { how: text ? 'text' : 'url' }) }
          q.delete('url'); q.delete('text')
          const rest = q.toString()
          window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash)
        }
      } catch { /* a prefilled link is a convenience */ }
    }
    const pre = prefill.current
    // it never replaces a listing already saved and under way
    if ((pre.url || pre.text) && (['welcome', 'link', 'paste'].includes(was.step) || !was.id)) was = { ...EMPTY, card_asked: was.card_asked, step: pre.text ? 'paste' : 'link', link: pre.url }
    setD(was); setOpenTime(was.facts.open_house); setLoaded(true); ev('rv_open')
    if (pre.sample) { pre.sample = false; void trySample('link') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (loaded) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)) } catch { /* noop */ } } }, [d, loaded])

  // a signed-in agent: where their plan stands, their end card, the script
  // they were on; and on a phone with nothing started, their last listing
  useEffect(() => {
    if (!loaded || !ready || !userId) return
    let gone = false
    void getMyRealtorHome({ data: { ...(d.id ? { listing_id: d.id } : {}), ...(d.script_id ? { script_id: d.script_id } : {}) } }).then((r) => {
      if (gone) return
      setHome(true)
      if (!r.open) return
      setUsage(r.usage); setAgent(r.agent); setPaid(r.paid); setAdmin(r.admin)
      if (r.agent) setCard(r.agent)
      // a guest who just signed in over their finished video: the claim sets the listing and the script
      if (stepNow.current === 'gfilm') return
      const sc = r.script
      setScript(sc)
      setD((x) => {
        const l = r.listing
        if (l && ((x.step === 'link' || x.step === 'welcome') && !x.link && !x.facts.address)) return { ...x, step: 'board', source: l.source, url: l.url, link: l.url ?? '', facts: l.facts, details: l.details, offered: [], must_say: l.must_say, never_say: l.never_say, status: l.status, open_read: !!l.facts.open_house, id: l.id }
        // a draft past sign-up with no saved listing behind it goes back to the fact sheet
        if (AFTER_SIGNIN.includes(x.step) && x.step !== 'creations' && !x.id) return { ...x, step: x.facts.address ? 'sheet' : 'link', script_id: null }
        // a draft that says "your script" with no script to show goes back to picking the video
        if (NEEDS_SCRIPT.includes(x.step) && (!sc || sc.id !== x.script_id)) return { ...x, step: x.id ? 'video' : 'sheet', script_id: null }
        return x
      })
      if (r.listing) setOpenTime((t) => t || r.listing!.facts.open_house)
    }).catch(() => { if (!gone) setHome(true) })
    return () => { gone = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ready, userId])

  // back from Google or Apple on the sign-up screen: save what was confirmed
  useEffect(() => {
    if (loaded && ready && userId && step === 'signin') void save()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ready, userId, step])

  // signed out with a draft that is past sign-up (another tab signed out, an
  // old draft): back to the last screen a visitor can use
  useEffect(() => {
    if (!ready || !loaded || userId) return
    setD((x) => (AFTER_SIGNIN.includes(x.step) && x.step !== 'crisis' ? { ...x, step: x.facts.address ? 'sheet' : 'welcome', id: null, script_id: null } : x))
  }, [ready, loaded, userId])

  function take(r: Extract<ReadListingSheetResult, { ok: true }>) {
    edited.current = new Set()
    setD((x) => ({ ...x, step: 'sheet', source: r.source, url: r.url, host: r.host, insteadOf: r.instead_of ?? null, facts: { ...EMPTY_FACTS, ...r.facts }, details: r.details, offered: r.details, must_say: [], never_say: [], status: r.status, filmable: r.filmable, open_read: !!r.facts.open_house, id: null, shoot: null, script_id: null }))
    setOpenTime(r.facts.open_house ?? '')
    setScript(null)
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

  /** "No listing handy? Try a sample": the sample listing's sheet, at once.
   *  Nothing is fetched and its videos are not counted on the plan. */
  async function trySample(where: 'welcome' | 'link') {
    ev('rv_sample_tap', { where })
    setBusy('Opening the sample listing')
    const r = await readListingSheet({ data: { url: SAMPLE_LINK, anon_session_id: anonSessionId() } }).catch(() => null)
    setBusy(null)
    ev('rv_read_result', r?.ok ? { via: 'sample', ok: true, host: r.host, details: r.details.length, status: r.status, filmable: r.filmable } : { via: 'sample', ok: false, reason: r ? r.reason : 'failed' })
    if (!r?.ok) { setNote('The sample didn’t open. Check your connection and try again.'); go('link', true); return }
    setD((x) => ({ ...x, link: SAMPLE_LINK }))
    take(r)
  }

  function typeItIn() {
    ev('rv_type_it_in', { from: step })
    edited.current = new Set()
    setD((x) => ({ ...x, step: 'sheet', source: 'typed', url: null, host: null, facts: EMPTY_FACTS, details: [], offered: [], must_say: [], never_say: [], status: 'listed', filmable: true, open_read: false, id: null, shoot: null, script_id: null }))
    setOpenTime('')
    setScript(null)
    setNote(null)
    ev('rv_step', { step: 'sheet' })
  }

  function setFact(key: FactKey, value: string) {
    if (!edited.current.has(key)) { edited.current.add(key); ev('rv_fact_edit', { field: key, source: d.source, host: d.host, was_blank: !d.facts[key].trim() }) }
    setD((x) => ({ ...x, facts: { ...x.facts, [key]: value } }))
    if (key === 'open_house') setOpenTime(value)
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

  async function save(wantQuick: boolean = !!d.quick) {
    if (saving.current) return
    saving.current = true
    setBusy('Saving your listing')
    const r = await saveMyListing({ data: { listing: { ...(d.id ? { id: d.id } : {}), source: d.source, url: d.url, facts: d.facts, details: d.details, must_say: d.must_say, never_say: d.never_say, status: d.status } } }).catch(() => null)
    saving.current = false
    setBusy(null)
    if (r?.ok) {
      const l = r.listing
      // a listing just saved for the first time picks its status next; one whose facts were changed goes back to its board
      // "Customize first" opens the one-screen menu on the video picked for it
      const custom = !d.id && !wantQuick && !!d.custom
      const next: Step = d.id ? 'board' : custom ? 'custom' : 'status'
      if (custom) { const q = quickPick(l.status); setD((x) => ({ ...x, shoot: q.shoot, length: q.length, tone: q.tone, camera: q.camera, rooms: [...ROOM_KEYS], story: '' })) }
      // the facts changed: a script written from the old ones is not shown again
      setScript(null)
      setD((x) => ({ ...x, step: next, id: l.id, facts: l.facts, details: l.details, must_say: l.must_say, never_say: l.never_say, script_id: null }))
      setOpenTime(l.facts.open_house)
      setNote(null)
      setGood(d.id ? 'Your facts are saved. New scripts use them.' : null)
      ev('rv_saved', { source: d.source, again: !!d.id })
      ev('rv_step', { step: next })
      // "Yes. Shoot now": straight on to the script and the camera
      if (wantQuick && !d.id) void shootNow(l.id, l.status)
      return
    }
    ev('rv_save_failed', { reason: r ? r.reason : 'failed' })
    setD((x) => ({ ...x, step: 'sheet' }))
    setNote(r?.reason === 'no_address' ? 'Add the address first.' : r?.reason === 'not_set_up' ? NOT_SET_UP : r?.reason === 'off' ? 'This isn’t open yet.' : 'That didn’t save. Try again.')
  }

  /** `choice` is set only by the two buttons of the shorter first video. */
  function confirm(choice?: 'shoot' | 'customize') {
    ev('rv_confirm', { source: d.source, host: d.host, facts: FACT_FIELDS.filter((f) => d.facts[f.key].trim()).length, edited: edited.current.size, details: d.details.length, must_say: d.must_say.length, never_say: d.never_say.length, signed_in: !!userId })
    if (choice) ev(QUICK_EVENTS.realtors.choice, { choice, signed_in: !!userId })
    const wantQuick = choice === 'shoot'
    patch({ quick: wantQuick, custom: choice === 'customize' })
    if (userId) void save(wantQuick)
    // "Shoot now" before sign-up: straight to the script and the camera; signing in comes when the video is saved
    else if (wantQuick) void shootNowGuest()
    else go('signin')
  }

  const sheetNow = () => ({ source: d.source, url: d.url, facts: d.facts, details: d.details, must_say: d.must_say, never_say: d.never_say, status: d.status })

  /** "Yes. Shoot now" for a visitor who has not signed up (Candy, Dec 16
   *  2026: "after the shoot is done, sign in to download"). What cannot be
   *  written for a guest goes to the sign-in screen, the path as it was. */
  async function shootNowGuest() {
    const q = quickPick(d.status)
    // the same home again (they came back from the camera): the script they have, and the shots kept on this phone
    if (d.guest && !d.guest.claimed && d.guest.shoot === q.shoot && d.guest_for === d.facts.address.trim()) { setAskSign(false); go('gfilm'); return }
    ev('rv_write_tap', { shoot: q.shoot, tone: q.tone, has_story: false, again: false, quick: true, guest: true })
    setBusy(WRITING)
    const r = await writeGuestQuickScript({ data: { listing: sheetNow(), anon_session_id: anonSessionId() } }).catch(() => null)
    setBusy(null)
    ev('rv_write_result', r ? (r.ok ? { ok: true, shots: r.script.shots.length, quick: true, guest: true } : { ok: false, reason: r.reason, quick: true, guest: true }) : { ok: false, reason: 'no_answer', quick: true, guest: true })
    if (r?.ok) {
      guestMade.current = null
      setMade(false); setAskSign(false); setClaimNote(null)
      setD((x) => ({ ...x, step: 'gfilm', quick: false, guest: r.script, guest_for: x.facts.address.trim(), shoot: r.script.shoot, length: r.script.length, tone: r.script.tone, camera: r.script.camera, story: '' }))
      ev('rv_film_tap', { shoot: r.script.shoot, tone: r.script.tone, edited: 0, locked: 0, quick: true, guest: true })
      ev('rv_step', { step: 'gfilm' })
      try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
      return
    }
    if (r?.reason === 'crisis') { go('crisis'); return }
    if (r?.reason === 'chips') { setNote(`Change this before we write: “${r.chips[0]!.chip}” describes people (“${r.chips[0]!.word}”). Describe the home instead.`); return }
    if (r?.reason === 'no_address') { setNote('Add the address first.'); return }
    if (!r || r.reason === 'failed') { setNote('We couldn’t write your script just now. Try again.'); return }
    // too many for one day, or not available to a guest: sign in first, then it carries on to the camera
    go('signin')
  }

  /** The guest signed in over their finished video: keep the listing and the
   *  script under the account, count the video, and let it be saved. */
  async function claim() {
    const g = d.guest
    if (!g || g.claimed || claiming.current) return
    claiming.current = true
    setClaimNote(null)
    const { claimed: _c, ...scriptIn } = g
    void _c
    const r = await claimQuickScript({ data: { listing: sheetNow(), script: scriptIn } }).catch(() => null)
    claiming.current = false
    ev('rv_quick_claim', r ? (r.ok ? { ok: true } : { ok: false, reason: r.reason }) : { ok: false, reason: 'no_answer' })
    if (!r) { setClaimNote('That didn’t go through. Check your connection and try again.'); return }
    if (!r.ok) {
      if (r.reason === 'limited') { setUsage(r.usage); setAskSign(false); go('limit'); return }
      setClaimNote(r.reason === 'not_set_up' ? NOT_SET_UP : 'We couldn’t save that to your account. Try again.')
      return
    }
    const l = r.listing
    setScript(r.script); setUsage(r.usage); setAskSign(false)
    setOpenTime(l.facts.open_house)
    setD((x) => ({ ...x, id: l.id, facts: l.facts, details: l.details, must_say: l.must_say, never_say: l.never_say, script_id: r.script.id, guest: x.guest ? { ...x.guest, claimed: true } : x.guest }))
    // the video made before signing in is counted and kept now (or as soon as it comes back from the phone)
    claimedScript.current = r.script
    if (guestMade.current) videoMade(guestMade.current, r.script)
  }
  // signed in (in place, or back from Google or Apple) on a guest's video: claim it
  useEffect(() => {
    if (loaded && ready && userId && step === 'gfilm' && d.guest && !d.guest.claimed) void claim()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ready, userId, step, d.guest?.claimed])

  /** "Yes. Shoot now" (Dec 16 2026): the first video of the listing's status
   *  on defaults, written from the listing alone, then the camera. Whatever
   *  stops it lands on a screen of the flow as it was, never a dead end. */
  async function shootNow(listingId: string, status: SaleStatus) {
    const q = quickPick(status)
    setD((x) => ({ ...x, quick: false, shoot: q.shoot, length: q.length, tone: q.tone, camera: q.camera, story: '' }))
    ev('rv_write_tap', { shoot: q.shoot, tone: q.tone, has_story: false, again: false, quick: true })
    setBusy(WRITING)
    const r = await writeMyScript({ data: { listing_id: listingId, shoot: q.shoot, tone: q.tone, length: q.length, camera: q.camera, rooms: [], story: '' } }).catch(() => null)
    ev('rv_write_result', r ? (r.ok ? { ok: true, shots: r.script.shots.length, quick: true } : { ok: false, reason: r.reason, quick: true }) : { ok: false, reason: 'no_answer', quick: true })
    if (!r?.ok) {
      setBusy(null)
      if (r?.reason === 'crisis') { go('crisis'); return }
      if (r?.reason === 'limited') { setUsage(r.usage); go('limit'); return }
      if (r?.reason === 'chips') { go('sheet'); setNote(`Change this before we write: “${r.chips[0]!.chip}” describes people (“${r.chips[0]!.word}”). Describe the home instead.`); return }
      // anything else: the video is picked by hand, as before
      go('video')
      setNote(r?.reason === 'enough_today' ? 'That’s a lot of scripts for one day. Come back tomorrow, or pick a video you already have a script for.' : r?.reason === 'not_set_up' ? NOT_SET_UP : 'We couldn’t write your script just now. Pick your video to try again.')
      return
    }
    setScript(r.script); setUsage(r.usage)
    setLi(0); setEditing(null); setOptions(null); setTried([]); setMade(false)
    const ready = await readyToFilm({ data: { script_id: r.script.id } }).catch(() => null)
    setBusy(null)
    if (ready && !ready.ok && ready.reason === 'limited') { setD((x) => ({ ...x, script_id: r.script.id })); setUsage(ready.usage); go('limit'); return }
    if (!ready?.ok) {
      // the script is written: show it, and "Film it" tries again
      setD((x) => ({ ...x, step: 'script', script_id: r.script.id }))
      ev('rv_step', { step: 'script' })
      return
    }
    setUsage(ready.usage)
    video.current = null
    setD((x) => ({ ...x, step: 'film', script_id: r.script.id, quick_film: true }))
    ev('rv_film_tap', { shoot: r.script.shoot, tone: r.script.tone, edited: 0, locked: 0, quick: true })
    ev('rv_step', { step: 'film' })
    try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
  }

  function startOver() {
    ev('rv_another')
    setPasted('')
    edited.current = new Set()
    setScript(null)
    setOpenTime('')
    setMade(false)
    setBoard(null)
    setGood(null)
    setD({ ...EMPTY, step: 'link', card_asked: d.card_asked })
    setNote(null)
  }

  /* ───────── the listing board ───────── */
  // the board is read each time it opens: a video just made shows as made
  useEffect(() => {
    if (step !== 'board' || !d.id || !userId) return
    let gone = false
    void getMyBoard({ data: { listing_id: d.id } }).then((r) => { if (!gone) setBoard(r) }).catch(() => { if (!gone) setBoard({ ok: false, today: '', made: [], waiting: [], others: [] }) })
    return () => { gone = true }
  }, [step, d.id, userId])

  /** "Refresh facts": read the link again and hand the sheet back to be checked. */
  async function refresh() {
    if (!d.id) return
    ev('rv_refresh_tap')
    setGood(null)
    setBusy('Reading your listing again')
    const r = await refreshMyListing({ data: { listing_id: d.id } }).catch(() => null)
    setBusy(null)
    ev('rv_refresh_result', r ? (r.ok ? { ok: true } : { ok: false, reason: r.reason }) : { ok: false, reason: 'no_answer' })
    if (!r) { setNote('That didn’t go through. Check your connection and try again.'); return }
    if (!r.ok) {
      setNote(r.reason === 'blocked' ? 'That site didn’t let us read the page this time. Tap “Change the facts” to update them by hand.' : r.reason === 'slow_down' ? 'That’s a lot of reads for one day. Tap “Change the facts” to update them by hand.' : r.reason === 'no_link' ? 'This listing has no link to read again. Tap “Change the facts” to update them.' : r.reason === 'not_set_up' ? NOT_SET_UP : 'We couldn’t read the page just now. Try again, or tap “Change the facts”.')
      return
    }
    const m = mergeRefresh({ facts: d.facts, details: d.details }, { facts: r.facts, details: r.details })
    if (!m.changes.length && !m.added.length) { setNote(null); setGood(`Nothing changed on ${r.host}. Your facts are up to date.`); return }
    edited.current = new Set()
    setD((x) => ({ ...x, step: 'sheet', host: r.host, facts: m.facts, details: m.details, offered: [...x.offered, ...m.added], filmable: r.filmable, open_read: x.open_read || !!m.facts.open_house }))
    setOpenTime(m.facts.open_house)
    setNote(`Read again from ${r.host}. ${m.changes.length ? `Changed: ${changesLine(m.changes)}.` : 'The facts are the same.'}${m.added.length ? ` New to mention: ${m.added.join(', ')}.` : ''} Check it and tap “Yes, that’s it”.${m.changes.some((c) => c.key === 'price') ? ' A new price has its own video: set the status to “Price changed”.' : ''}`)
    ev('rv_step', { step: 'sheet' })
    try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
  }

  /** Another of the agent's listings, from the board. */
  async function openListing(id: string) {
    ev('rv_switch_listing')
    setBusy('One moment')
    const r = await getMyRealtorHome({ data: { listing_id: id } }).catch(() => null)
    setBusy(null)
    const l = r?.listing
    if (!l || l.id !== id) { setNote('We couldn’t open that listing. Try again.'); return }
    setScript(null); setBoard(null); setGood(null); setMade(false)
    setOpenTime(l.facts.open_house)
    setD((x) => ({ ...x, step: 'board', source: l.source, url: l.url, link: l.url ?? '', host: null, facts: l.facts, details: l.details, offered: [], must_say: l.must_say, never_say: l.never_say, status: l.status, filmable: true, open_read: !!l.facts.open_house, id: l.id, shoot: null, script_id: null }))
    setNote(null)
  }

  /** A script written earlier and not filmed yet, from the board. */
  async function openScript(id: string) {
    if (!d.id) return
    ev('rv_open_script')
    setBusy('One moment')
    const r = await getMyRealtorHome({ data: { listing_id: d.id, script_id: id } }).catch(() => null)
    setBusy(null)
    const sc = r?.script
    if (!sc) { setNote('We couldn’t open that script. Pick the video to write a new one.'); return }
    setScript(sc)
    setLi(0); setEditing(null); setOptions(null); setTried([]); setMade(false)
    setD((x) => ({ ...x, step: 'script', script_id: sc.id, shoot: sc.shoot, tone: sc.tone, length: sc.length, camera: sc.camera, rooms: sc.shoot === 'tour' && sc.rooms.length ? (sc.rooms as RoomKey[]) : x.rooms, story: sc.story }))
    setNote(null)
    ev('rv_step', { step: 'script' })
  }

  /* ───────── status → the video → the script ───────── */
  const kind = propertyKind(d.facts.type)
  const rooms = roomsFor(kind)
  const ticked = d.rooms.filter((r) => rooms.includes(r))
  const shoot = d.shoot ? shootByKey(d.shoot) : null

  async function pickStatus(status: SaleStatus) {
    ev('rv_status', { status, was: d.status })
    patch({ status })
    if (d.id) {
      const r = await setMyListingStatus({ data: { listing_id: d.id, status } }).catch(() => null)
      if (!r?.ok) ev('rv_status_failed', { reason: r ? r.reason : 'failed' })
    }
    go('video')
  }

  function pickShoot(key: ShootKey) {
    ev('rv_video', { shoot: key })
    // the rundown is read aloud: "no voice" is not offered for it
    patch({ shoot: key, length: defaultLength(key), camera: cameraAllowed(key, d.camera) ? d.camera : 'me' })
    go('how')
  }

  function tick(r: RoomKey) {
    const on = d.rooms.includes(r)
    if (on && ticked.length <= 1) return
    patch({ rooms: on ? d.rooms.filter((x) => x !== r) : ROOM_KEYS.filter((x) => x === r || d.rooms.includes(x)) })
    ev('rv_room', { room: r, on: !on })
  }

  async function howNext() {
    if (!d.shoot) return
    ev('rv_how', { shoot: d.shoot, tone: d.tone, length: d.length, camera: d.camera, rooms: d.shoot === 'tour' ? ticked.length : null, open_house: SAYS_WHEN.includes(d.shoot) ? !!openTime.trim() : null })
    // the open-house day and time are a fact of the listing, kept on its sheet
    if (d.id && SAYS_WHEN.includes(d.shoot) && openTime.trim() !== d.facts.open_house.trim()) {
      const r = await setMyListingStatus({ data: { listing_id: d.id, open_house: openTime.trim() } }).catch(() => null)
      if (r?.ok) setD((x) => ({ ...x, facts: r.listing.facts }))
    }
    go('story')
  }

  /* ───────── "Customize first": one menu (Dec 16 2026) ───────── */
  const [row, setRow] = useState<string | null>(null)
  const openRow = (key: string) => { setRow((r) => (r === key ? null : key)); if (row !== key) ev(QUICK_EVENTS.realtors.row, { row: key }) }
  const changed = (key: string, to: unknown) => ev(QUICK_EVENTS.realtors.change, { row: key, to })
  /** the status changes the videos it has: the first one is picked, at its own length */
  function customStatus(status: SaleStatus) {
    const first = shootsFor(status)[0]!.key
    patch({ status, shoot: first, length: defaultLength(first), camera: cameraAllowed(first, d.camera) ? d.camera : 'me' })
    changed('status', status)
  }
  function customShoot(key: ShootKey) {
    patch({ shoot: key, length: defaultLength(key), camera: cameraAllowed(key, d.camera) ? d.camera : 'me' })
    changed('video', key)
  }
  /** "Write my script": the status and the open-house time are kept on the listing, then the script is written */
  async function customWrite() {
    if (!d.id || !d.shoot) return
    ev('rv_how', { shoot: d.shoot, tone: d.tone, length: d.length, camera: d.camera, rooms: d.shoot === 'tour' ? ticked.length : null, open_house: SAYS_WHEN.includes(d.shoot) ? !!openTime.trim() : null, custom: true })
    const keepTime = SAYS_WHEN.includes(d.shoot) && openTime.trim() !== d.facts.open_house.trim()
    const r = await setMyListingStatus({ data: { listing_id: d.id, status: d.status, ...(keepTime ? { open_house: openTime.trim() } : {}) } }).catch(() => null)
    if (r?.ok) setD((x) => ({ ...x, facts: r.listing.facts }))
    else ev('rv_status_failed', { reason: r ? r.reason : 'failed', custom: true })
    await write()
  }

  // the type box on "What do you tell buyers" is one line until it is tapped or holds words
  const [typing, setTyping] = useState(false)
  const mic = useDictation((how, text) => {
    ev('rv_mic', { how })
    if (how === 'heard') { patch({ story: text }); setNote(null) }
    else if (how === 'silent') setNote('I didn’t hear anything. Tap and try again, or type it.')
    else setNote(how === 'blocked' ? 'Your mic is off for this page. Type it instead.' : 'This browser can’t listen. Type it instead.')
  })

  async function write(opts: { story?: string; again?: string } = {}) {
    if (!d.id || !d.shoot) return
    const story = opts.story ?? d.story
    ev('rv_write_tap', { shoot: d.shoot, tone: d.tone, has_story: !!story.trim(), again: !!opts.again })
    setBusy(WRITING)
    const r = await writeMyScript({ data: { listing_id: d.id, shoot: d.shoot, tone: d.tone, length: d.length, camera: d.camera, rooms: d.shoot === 'tour' ? ticked : [], story, ...(opts.again ? { again: opts.again } : {}) } }).catch(() => null)
    setBusy(null)
    ev('rv_write_result', r ? (r.ok ? { ok: true, shots: r.script.shots.length } : { ok: false, reason: r.reason }) : { ok: false, reason: 'no_answer' })
    if (!r) { setNote('That didn’t go through. Check your connection and try again.'); return }
    if (r.ok) {
      setScript(r.script); setUsage(r.usage)
      setLi(0); setEditing(null); setOptions(null); setTried([]); setMade(false)
      setD((x) => ({ ...x, step: 'script', script_id: r.script.id }))
      setNote(null)
      ev('rv_step', { step: 'script' })
      try { window.scrollTo({ top: 0 }) } catch { /* noop */ }
      return
    }
    switch (r.reason) {
      case 'crisis': go('crisis'); return
      case 'limited': setUsage(r.usage); go('limit'); return
      case 'enough_today': setUsage(r.usage); setNote('That’s a lot of scripts for one day. Work with the one you have, or come back tomorrow.'); return
      case 'chips': go('sheet'); setNote(`Change this before we write: “${r.chips[0]!.chip}” describes people (“${r.chips[0]!.word}”). Describe the home instead.`); return
      case 'sign_in': go('signin'); return
      case 'not_found': go('sheet'); setNote('We couldn’t find that listing. Check the facts and tap “Yes, that’s it” again.'); return
      case 'bad_pick': go('video'); return
      case 'not_set_up': setNote(NOT_SET_UP); return
      case 'off': setNote('This isn’t open yet.'); return
      default: setNote('We couldn’t write a script that passed every check just now. Try again.')
    }
  }

  /** the script as the agent has it: their own lines in place of the written ones */
  const view = useMemo(() => (script ? withEdits({ shots: script.shots }, script.lines) : null), [script])
  const unit = unitFor(script?.shoot)
  const Unit = unit === 'take' ? 'Take' : 'Shot'
  const voiced = script ? script.camera !== 'text' : true
  const again = script?.tone === 'funny' ? 'Funnier' : 'Another way'

  function closeCard() { setEditing(null); setOptions(null); setNote(null) }

  async function funnier(i: number) {
    if (!script || script.locks.includes(i)) return
    setLi(i); setEditing(null); setOptions(null); setNote(null)
    setWorking(i)
    const r = await touchMyScriptLine({ data: { script_id: script.id, shot: i, tried: li === i ? tried : [] } }).catch(() => null)
    setWorking(null)
    ev('rv_funnier', { shot: i + 1, tone: script.tone, ok: !!r?.ok, reason: r && !r.ok ? r.reason : null })
    if (r?.ok) { setOptions(r.options); setTried((t) => [...(li === i ? t : []), ...r.options].slice(-12)); return }
    setNote(r && !r.ok && r.reason === 'enough_today' ? 'That’s a lot of rewrites for one day. Edit it yourself, or keep it.' : 'No other version came back. Try again, or edit it yourself.')
  }

  async function keep(i: number, words: { line?: string; text?: string }, how: 'edit' | 'funnier') {
    if (!script) return
    setWorking(i)
    const r = await keepMyScriptLine({ data: { script_id: script.id, shot: i, ...words, how } }).catch(() => null)
    setWorking(null)
    if (r?.ok) { setScript(r.script); closeCard(); ev('rv_line_kept', { shot: i + 1, how }); return }
    setNote(r && !r.ok && r.reason === 'rule' ? `That line needs a change: ${r.rule}.` : 'That didn’t save. Try again.')
  }

  function editOrDone(i: number) {
    if (!view || !script || script.locks.includes(i)) return
    const s = view.shots[i]!
    if (li === i && editing) {
      const line = editing.line.replace(/\s+/g, ' ').trim()
      const text = editing.text.replace(/\s+/g, ' ').trim()
      if (line === s.line && text === s.text) { closeCard(); return }
      void keep(i, { ...(voiced && line !== s.line ? { line } : {}), ...(text !== s.text ? { text } : {}) }, 'edit')
      return
    }
    setLi(i); setOptions(null); setNote(null); setEditing({ line: s.line, text: s.text })
    ev('rv_edit', { shot: i + 1 })
  }

  async function lock(i: number) {
    if (!script) return
    const on = !script.locks.includes(i)
    if (li === i) closeCard()
    // shown at once; the server's answer is the record
    setScript({ ...script, locks: on ? [...script.locks, i].sort((a, b) => a - b) : script.locks.filter((x) => x !== i) })
    ev('rv_lock', { shot: i + 1, on })
    const r = await lockMyScriptLine({ data: { script_id: script.id, shot: i, on } }).catch(() => null)
    if (r?.ok) setScript(r.script)
  }

  async function filmIt() {
    if (!script) return
    ev('rv_film_tap', { shoot: script.shoot, tone: script.tone, edited: Object.keys(script.lines).length, locked: script.locks.length })
    setBusy('One moment')
    const r = await readyToFilm({ data: { script_id: script.id } }).catch(() => null)
    setBusy(null)
    if (!r) { setNote('That didn’t go through. Check your connection and try again.'); return }
    if (!r.ok) {
      if (r.reason === 'limited') { setUsage(r.usage); go('limit'); return }
      setNote(r.reason === 'not_set_up' ? NOT_SET_UP : 'That didn’t work. Try again.')
      return
    }
    setUsage(r.usage)
    setMade(false)
    video.current = null
    // from the script screen the camera starts the usual way, with "Before you film"
    patch({ quick_film: false })
    // a paying agent is asked for their end-card details once, before their first video
    if (paid && !hasCard(agent) && !d.card_asked) { openCard('script'); return }
    go('film')
  }

  function openCard(from: Step) {
    setGood(null)
    setCard(agent ?? EMPTY_AGENT)
    setCardFrom(from)
    ev('rv_card_open', { from, has: hasCard(agent) })
    go('agent')
  }
  const afterCard = () => go(cardFrom === 'script' && script ? 'film' : 'board')

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    const small = await smallPhoto(file)
    if (!small) { setNote('That picture didn’t work. Try another one.'); return }
    setNote(null)
    setCard((c) => ({ ...c, photo: small }))
    ev('rv_card_photo')
  }

  async function saveCard() {
    setBusy('Saving your details')
    const r = await saveMyAgentCard({ data: { card } }).catch(() => null)
    setBusy(null)
    ev('rv_card_saved', { ok: !!r?.ok, reason: r && !r.ok ? r.reason : null })
    if (r?.ok) { setAgent(r.agent); patch({ card_asked: true }); afterCard(); return }
    setNote(r?.reason === 'no_name' ? 'Add your name first.' : r?.reason === 'not_paid' ? 'Your details go on the end card with Basic.' : r?.reason === 'not_set_up' ? NOT_SET_UP : 'That didn’t save. Try again.')
  }

  /** The video was made on this phone: count it on the plan and keep it 30
   *  days in My creations, in the background; saving to the phone never waits. */
  function videoMade(v: MadeVideo, sc: MyScript | null = script) {
    // a guest's video waits here until they sign in to save it
    guestMade.current = v
    setMade(true)
    if (!sc) return
    const withCard = paid && hasCard(agent)
    video.current = (async () => {
      const rec = await recordMyRealtorVideo({ data: { script_id: sc.id, seconds: Math.min(180, v.seconds), ext: v.ext, audio: v.audio, facing: v.facing, style: v.style, shots: v.shots, card: withCard } }).catch(() => null)
      if (!rec?.ok) { ev('rv_film_problem', { what: 'not_counted', detail: rec ? rec.reason : 'no_answer' }); return null }
      if (rec.usage) setUsage(rec.usage)
      void (async () => {
        try {
          const link = await realtorVideoUploadLink({ data: { video_id: rec.video_id, ext: v.ext } })
          if (!link.ok) throw new Error('no link')
          const up = await supabase.storage.from('shop-videos').uploadToSignedUrl(link.path, link.token, v.blob, { contentType: v.blob.type || `video/${v.ext}`, upsert: true })
          if (up.error) throw new Error(up.error.message)
          await realtorVideoStored({ data: { video_id: rec.video_id, ext: v.ext, bytes: v.blob.size } })
        } catch (e) { ev('rv_film_problem', { what: 'not_stored', detail: (e instanceof Error ? e.message : String(e)).slice(0, 200) }) }
      })()
      return rec.video_id
    })()
  }

  function videoSaved(how: string) {
    void video.current?.then((id) => { if (id) void markMyRealtorVideo({ data: { video_id: id, how, from: 'ready' } }).catch(() => {}) })
  }

  async function openCreations() {
    go('creations')
    setCreations(null)
    setAskDelete(null)
    const r = await getMyRealtorCreations({ data: {} }).catch(() => null)
    setCreations(r?.ok ? r.videos : [])
    ev('rv_creations', { n: r?.videos.length ?? 0 })
  }
  async function downloadCreation(v: RealtorCreation) {
    if (!v.url || !v.ext) return
    setBusyId(v.id)
    try {
      const blob = await fetch(v.url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('gone'))))
      const how = await give(blob, fileName(v.title, v.ext))
      if (how !== 'cancelled') { ev('rv_creation_saved', { how }); void markMyRealtorVideo({ data: { video_id: v.id, how, from: 'creations' } }).catch(() => {}) }
    } catch { setNote('That video didn’t download. Try again.') }
    setBusyId(null)
  }
  async function removeCreation(v: RealtorCreation) {
    if (askDelete !== v.id) { setAskDelete(v.id); return }
    setBusyId(v.id)
    const r = await deleteMyRealtorVideo({ data: { video_id: v.id } }).catch(() => null)
    if (r?.ok) { setCreations((c) => (c ?? []).filter((x) => x.id !== v.id)); ev('rv_creation_deleted') }
    else setNote('That didn’t delete. Try again.')
    setAskDelete(null)
    setBusyId(null)
  }

  const back = step === 'script' && d.custom ? 'custom' : step === 'sheet' && d.id ? 'board' : step === 'creations' && !d.id ? 'link' : BACK[step]
  const testScript = step === 'film' && test ? cameraTestScript(d.facts, { ...test, rooms: [], tone: 'trust', camera: 'me' }) : null
  const hasAddress = d.facts.address.trim().length >= 3
  const summary = [d.facts.price, d.facts.beds && `${d.facts.beds} bd`, d.facts.baths && `${d.facts.baths} ba`].filter(Boolean).join(' · ')
  // an open-house time shows when the listing gave one, to be checked like every
  // other fact; otherwise it is asked with the open-house videos
  const fields = FACT_FIELDS.filter((f) => f.key !== 'open_house' || d.open_read || !!d.facts.open_house)
  const free = !usage || usage.tier === 'free'
  const sample = isSampleUrl(d.url)
  const left = sample ? SAMPLE_WORDS.left : usage ? videosLeftLine(usage) : null
  const withCard = paid && hasCard(agent)
  const end = endCard(d.facts, withCard ? agent : null)
  const price = usd(PLANS.basic.amount)
  // a signed-in agent's screens wait for their account to be read once
  const waiting = !loaded || (!!userId && AFTER_SIGNIN.includes(step) && !home)

  if (desk) return <RealtorsDesk admin={admin} onContinue={() => setDesk(false)} />

  // Session replay: only the welcome screen (Shutap's own copy) is shown;
  // every other step holds the agent's listing, facts, script or films and
  // has its text masked (privacy policy §2).
  const onWelcome = !testScript && !busy && !waiting && step === 'welcome'

  return (
    <div className="sb rv" data-ph-private={onWelcome ? undefined : ''}>
      <div className={onWelcome || (step === 'signin' && !busy && !waiting) ? 'sb-phone' : 'sb-phone sb-fit'}>
        <div className="sb-top">
          {back && !busy && step !== 'film' ? (
            <button type="button" className="sb-back" aria-label="Back" onClick={() => go(back)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
            </button>
          ) : <span />}
        </div>

        {testScript ? (
          <RealtorFilm
            clipKey={clipKey(testScript, 'me')} title={d.facts.address} shots={testScript.shots} camera="me" tone="trust" shoot={test?.shoot} end={end} marked={false}
            onMade={(v) => ev('rv_camera_test_made', { shots: v.shots, seconds: v.seconds, ext: v.ext })}
            onDone={() => { setTest(null); go('board') }} onBack={() => { setTest(null); go('board') }}
          />
        ) : busy === WRITING ? (
          <ScriptWait />
        ) : busy || waiting ? (
          <div className="sb-screen"><div className="sb-mid" style={{ alignItems: 'center' }}><LoadingDots label={busy ?? 'Loading'} />{busy && <p className="sb-small">{busy}</p>}</div></div>
        ) : step === 'welcome' ? (
          <Welcome label={ctaWords('realtors', 'top')} onStart={() => { ev('rv_start', { where: 'top', cta_words: ctaWords('realtors', 'top') }); go('link') }} onSample={() => void trySample('welcome')} />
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
              <button type="button" className="sb-white rv-try" onClick={() => void trySample('link')}>{SAMPLE_WORDS.try}</button>
              <button type="button" className="sb-quiet" onClick={() => { ev('rv_no_link'); go('paste') }}>No link yet? Paste the text or type it in</button>
              {userId && <button type="button" className="sb-quiet" onClick={() => void openCreations()}>My creations</button>}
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
              <p className="sb-sub">{sample ? 'This is the sample. Pick a video next and film it anywhere.' : d.source === 'typed' ? 'Type what you know. Your script uses only what’s here.' : 'Tap any box to change it. Your script uses only what’s here.'}</p>
            </div>
            <div className="sb-mid top rv-sheet">
              {note && <p className="rv-warn" role="status">{note}</p>}
              {!d.filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
              {sample && <p className="rv-sample" role="status"><b>Sample listing.</b> {SAMPLE_WORDS.sheet}</p>}
              {d.source !== 'typed' && <p className="rv-from">{d.source === 'link' && d.host ? `Read from ${d.host}${d.insteadOf ? `, because ${d.insteadOf} didn’t let us read your link` : ''}` : d.source === 'link' ? 'Read from your link' : 'Read from the text you pasted'}</p>}
              <div className="rv-grid">
                {fields.map((f) => (
                  <label key={f.key} className={`sb-label${f.wide ? ' wide' : ''}`}>{f.label}
                    {f.key === 'schools'
                      ? <textarea className="sb-input" rows={2} value={d.facts[f.key]} maxLength={f.max} readOnly={sample} onChange={(e) => setFact(f.key, e.target.value)} />
                      : <input className="sb-input" type="text" value={d.facts[f.key]} maxLength={f.max} autoComplete={f.key === 'address' ? 'street-address' : 'off'} inputMode={f.key === 'beds' || f.key === 'baths' || f.key === 'year' ? 'decimal' : 'text'} readOnly={sample} onChange={(e) => setFact(f.key, e.target.value)} />}
                  </label>
                ))}
              </div>
              {GROUPS.map((g) => (
                <section key={g.key} className="rv-group">
                  <p className="sb-small">{g.title}</p>
                  {g.key === 'details' && !sample && d.offered.some((o) => d.details.includes(o)) && <p className="sb-note" style={{ textAlign: 'left' }}>From the listing’s own words. Tap any that are wrong to remove them.</p>}
                  <div className="sb-pills">
                    {d[g.key].map((k) => <button key={k} type="button" className="sb-pill" style={{ minHeight: 40, fontSize: 14 }} aria-label={sample && g.key === 'details' ? k : `Remove ${k}`} disabled={sample && g.key === 'details'} onClick={() => removeChip(g.key, k)}>{k}{!(sample && g.key === 'details') && <span aria-hidden style={{ color: '#8a8490', fontSize: 17 }}>×</span>}</button>)}
                    {!d[g.key].length && <p className="sb-note" style={{ textAlign: 'left' }}>{g.hint}</p>}
                  </div>
                  {!(sample && g.key === 'details') && <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); addChip(g.key, g.max) }}>
                    <input className="sb-input" style={{ fontSize: 16, padding: '12px 16px' }} value={chip[g.key]} maxLength={CHIP_MAX} placeholder="Add your own" aria-label={g.add} onChange={(e) => setChip((c) => ({ ...c, [g.key]: e.target.value }))} />
                    <button type="submit" className="sb-white" style={{ background: '#1d1a22', color: '#fff', minHeight: 48 }} disabled={d[g.key].length >= g.max}>Add</button>
                  </form>}
                </section>
              ))}
            </div>
            <div className="sb-foot rv-foot">
              {quick && !d.id ? (
                <>
                  {/* the shorter first video (Dec 16 2026): one choice after the facts are confirmed */}
                  <button type="button" className="sb-btn" disabled={!hasAddress} onClick={() => confirm('shoot')}>Yes. Shoot now</button>
                  {hasAddress && <p className="sb-note">The camera opens with your lines and directions on screen.</p>}
                  <button type="button" className="sb-skip" disabled={!hasAddress} onClick={() => confirm('customize')}>Yes. Customize first</button>
                </>
              ) : (
                <button type="button" className="sb-btn" disabled={!hasAddress} onClick={() => confirm()}>{sample ? 'Yes, try it with this one' : 'Yes, that’s it'}</button>
              )}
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
        ) : step === 'board' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Your <b>listing</b></h1></div>
            <div className="sb-mid top rv-board">
              {good && <p className="rv-good" role="status">{good}</p>}
              {note && <p className="rv-warn" role="status">{note}</p>}
              <div className="sb-card" style={{ cursor: 'default' }}>
                <b style={{ fontSize: 19 }}>{d.facts.address}</b>
                <span>{[summary, d.facts.city].filter(Boolean).join(' · ') || 'No price, beds or baths yet'}</span>
                <div className="rv-chips">
                  <button type="button" className="rv-status" onClick={() => go('status')}>{STATUSES.find((x) => x.key === d.status)!.name}<i>change</i></button>
                  {d.url && !sample ? <button type="button" className="sb-white" onClick={() => void refresh()}>Refresh facts</button> : null}
                  <button type="button" className="sb-white" onClick={() => go('sheet')}>Change the facts</button>
                </div>
              </div>
              {!d.filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
              <p className="rv-cap">Videos for this status</p>
              {boardRows(d.status, board?.made ?? [], board?.waiting ?? [], board?.today ?? '').map((r) => (
                <button key={r.shoot} type="button" className="sb-card rv-vrow" onClick={() => { ev('rv_board_video', { shoot: r.shoot, state: r.state }); if (r.state === 'script' && r.script_id) void openScript(r.script_id); else pickShoot(r.shoot) }}>
                  <b>{r.name}</b><em className={r.state}>{board ? r.tag : '…'}</em>
                </button>
              ))}
              {board && madeElsewhere(d.status, board.made).length > 0 && <p className="sb-note" style={{ textAlign: 'left' }}>Also made for this listing: {madeElsewhere(d.status, board.made).join(', ')}. They’re in My creations.</p>}
              {sample && <p className="rv-sample" role="status"><b>This video doesn’t count.</b> Sample videos are free. Your free videos stay for your own listings.</p>}
              {!sample && usage && usage.videos.cap !== null && left && (
                <div className="sb-card rv-plan-left" style={{ cursor: 'default' }}>
                  <b>{left}</b>
                  <div aria-hidden="true"><i style={{ width: `${Math.round((Math.min(usage.videos.used, usage.videos.cap) / Math.max(1, usage.videos.cap)) * 100)}%` }} /></div>
                </div>
              )}
              {board && board.others.length > 0 && (
                <>
                  <p className="rv-cap">Your other listings</p>
                  {board.others.map((l) => <button key={l.id} type="button" className="sb-card rv-vrow" onClick={() => void openListing(l.id)}><b>{l.address.split(',')[0]}</b><em>{STATUSES.find((x) => x.key === l.status)!.name}</em></button>)}
                </>
              )}
              {admin && (
                <div className="rv-test">
                  <p className="sb-small">Camera test (admin)</p>
                  <p className="sb-note" style={{ textAlign: 'left' }}>Film with stand-in lines to try the camera without a script. Nothing is counted or kept.</p>
                  {CAMERA_TESTS.map((t) => <button key={t.shoot} type="button" className="sb-white" onClick={() => { ev('rv_camera_test', t); setTest(t); go('film') }}>{t.shoot === 'rundown' ? 'Teleprompter · ' : 'Film '}{lengthLabel(t.shoot, t.length)}</button>)}
                </div>
              )}
            </div>
            <div className="sb-foot rv-foot">
              <button type="button" className="sb-btn" onClick={() => { setGood(null); go('video') }}>{board?.made.length ? 'Make the next video' : 'Make a video'}</button>
              <p className="rv-foot-links"><button type="button" className="sb-link" onClick={() => void openCreations()}>My creations</button> · <button type="button" className="sb-link" onClick={startOver}>{sample ? 'I have my own listing now' : 'Add another listing'}</button>{paid && <> · <button type="button" className="sb-link" onClick={() => openCard('board')}>My end card</button></>}</p>
            </div>
          </div>
        ) : step === 'custom' && shoot ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Customize <b>your video</b></h1><p className="sb-sub">Tap only what you want to change. The rest stays as it is.</p></div>
            <div className="sb-mid top">
              {note && <p className="rv-warn" role="status">{note}</p>}
              {!d.filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
              <div className="qc-list">
                <CustomRow label="Listing status" value={STATUSES.find((s) => s.key === d.status)!.name} open={row === 'status'} onToggle={() => openRow('status')}>
                  <div className="sb-pills" role="group" aria-label="Listing status">{STATUSES.map((s) => <button key={s.key} type="button" className="sb-pill" aria-pressed={s.key === d.status} onClick={() => customStatus(s.key)}>{s.name}</button>)}</div>
                </CustomRow>
                <CustomRow label="Video" value={shoot.name} open={row === 'video'} onToggle={() => openRow('video')}>
                  {shootsFor(d.status).map((s) => <button key={s.key} type="button" className="sb-card" aria-pressed={s.key === d.shoot} onClick={() => customShoot(s.key)}><b>{s.name}</b><span>{s.key === 'tour' && kind !== 'house' ? (kind === 'land' ? 'Walk the land, stop by stop.' : 'Walk through the home, room by room.') : SHOOT_LINES[s.key]}</span></button>)}
                </CustomRow>
                <CustomRow label="Tone" value={TONES.find((x) => x.key === d.tone)!.name} open={row === 'tone'} onToggle={() => openRow('tone')}>
                  <div className="sb-pills" role="group" aria-label="Tone">{TONES.map((x) => <button key={x.key} type="button" className="sb-pill" aria-pressed={x.key === d.tone} onClick={() => { patch({ tone: x.key }); changed('tone', x.key) }}>{x.name}</button>)}</div>
                  <p className="rv-hint">{TONE_LINES[d.tone]}</p>
                </CustomRow>
                {shoot.lengths.length > 1 && (
                  <CustomRow label="Length" value={lengthLabel(shoot.key, d.length, ticked)} open={row === 'length'} onToggle={() => openRow('length')}>
                    <div className="sb-pills" role="group" aria-label="Length">{[...shoot.lengths].sort((a, b) => a - b).map((n) => <button key={n} type="button" className="sb-pill" aria-pressed={n === d.length} onClick={() => { patch({ length: n }); changed('length', n) }}>{lengthLabel(shoot.key, n, ticked)}</button>)}</div>
                  </CustomRow>
                )}
                <CustomRow label="Who’s on camera" value={CAMERAS.find((c) => c.key === d.camera)!.name} open={row === 'camera'} onToggle={() => openRow('camera')}>
                  {CAMERAS.filter((c) => cameraAllowed(shoot.key, c.key)).map((c) => (
                    <button key={c.key} type="button" className="sb-card" aria-pressed={c.key === d.camera} onClick={() => { patch({ camera: c.key }); changed('camera', c.key) }}>
                      <b>{c.name}</b><span>{c.key !== 'me' && kind !== 'house' ? CAMERA_LINES[c.key].replace('the house', kind === 'land' ? 'the land' : 'the home') : CAMERA_LINES[c.key]}</span>
                    </button>
                  ))}
                </CustomRow>
                {shoot.key === 'tour' && (
                  <CustomRow label="Rooms to film" value={`${ticked.length} rooms`} open={row === 'rooms'} onToggle={() => openRow('rooms')}>
                    <div className="sb-pills" role="group" aria-label="Rooms to film">{rooms.map((r) => <button key={r} type="button" className="sb-pill" aria-pressed={d.rooms.includes(r)} onClick={() => tick(r)}>{roomName(r, kind)}</button>)}</div>
                    {d.length === 30 && ticked.length > 4 && <p className="rv-hint">A 30-second tour films the first four rooms you ticked.</p>}
                  </CustomRow>
                )}
                {SAYS_WHEN.includes(shoot.key) && (
                  <CustomRow label="Open house day and time" value={openTime.trim() ? openTime.trim().slice(0, 24) : 'Not added'} open={row === 'open'} onToggle={() => openRow('open')}>
                    <input className="sb-input" type="text" value={openTime} maxLength={160} placeholder="Saturday 1 to 4pm" aria-label="Open house day and time" onChange={(e) => setOpenTime(e.target.value)} />
                    <span className="rv-hint">Your video says it exactly as you type it, and never any other day or time.</span>
                  </CustomRow>
                )}
                <CustomRow label="What you tell buyers" value={d.story.trim() ? 'Added' : 'Not added'} open={row === 'story'} onToggle={() => openRow('story')}>
                  <textarea className="sb-input" rows={3} maxLength={600} value={d.story} aria-label="What do you tell buyers about this house?" placeholder="The kitchen gets the morning sun, and the oak out back is 80 years old." onChange={(e) => patch({ story: e.target.value })} />
                  <button type="button" className="sb-white" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={mic.toggle}>{mic.listening ? (mic.loud ? 'Listening. Tap to stop.' : 'Turning on your mic…') : 'Talk instead'}</button>
                  {mic.listening && mic.live && <p className="sb-heard" aria-live="polite">{mic.live}</p>}
                  <span className="rv-hint">Optional. Your words go into the script.</span>
                </CustomRow>
              </div>
              {left && <p className="rv-left">{left}</p>}
            </div>
            <div className="sb-foot"><button type="button" className="sb-btn" disabled={mic.listening} onClick={() => void customWrite()}>Write my script</button></div>
          </div>
        ) : step === 'status' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">What’s <b>the listing’s status?</b></h1><p className="sb-sub">Each status has its own videos.</p></div>
            <div className="sb-mid top">
              {note && <p className="rv-warn" role="status">{note}</p>}
              {!d.filmable && <p className="rv-warn" role="status">The listing’s page says this home is pending or sold. Videos are for homes still for sale.</p>}
              {STATUSES.map((s) => (
                <button key={s.key} type="button" className="sb-card" aria-pressed={s.key === d.status} onClick={() => void pickStatus(s.key)}>
                  <span className="rv-row"><b>{s.name}</b>{s.key === d.status && d.source !== 'typed' && <em>From your listing</em>}</span>
                  <span>{STATUS_LINES[s.key]}</span>
                </button>
              ))}
              {left && <p className="rv-left">{left}</p>}
            </div>
            <div className="sb-foot"><p className="sb-note">Pending or sold? There’s nothing to film.</p></div>
          </div>
        ) : step === 'video' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Pick <b>your video</b></h1><p className="sb-sub">{STATUSES.find((s) => s.key === d.status)!.name} · what agents post at this stage.</p></div>
            <div className="sb-mid top">
              {note && <p className="rv-warn" role="status">{note}</p>}
              {shootsFor(d.status).map((s) => (
                <button key={s.key} type="button" className="sb-card" onClick={() => pickShoot(s.key)}>
                  <b>{s.name}</b>
                  <span>{s.key === 'tour' && kind !== 'house' ? (kind === 'land' ? 'Walk the land, stop by stop.' : 'Walk through the home, room by room.') : SHOOT_LINES[s.key]}</span>
                  <span className="rv-secs"><em>{lengthLabel(s.key, s.lengths[0], rooms)}</em>{s.lengths.length > 1 && <i>or {s.lengths[1]} sec</i>}</span>
                </button>
              ))}
            </div>
            <div className="sb-foot"><button type="button" className="sb-quiet" onClick={() => go('status')}>Change the status</button></div>
          </div>
        ) : step === 'how' && shoot ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Make it <b>yours</b></h1><p className="sb-sub">{shoot.name}</p></div>
            <div className="sb-mid top rv-how-pick">
              <p className="rv-cap">Tone</p>
              <div className="sb-pills" role="group" aria-label="Tone">{TONES.map((t) => <button key={t.key} type="button" className="sb-pill" aria-pressed={t.key === d.tone} onClick={() => patch({ tone: t.key })}>{t.name}</button>)}</div>
              <p className="rv-hint">{TONE_LINES[d.tone]}</p>
              <p className="rv-cap">Length</p>
              <div className="sb-pills" role="group" aria-label="Length">{[...shoot.lengths].sort((a, b) => a - b).map((n) => <button key={n} type="button" className="sb-pill" aria-pressed={n === d.length} onClick={() => patch({ length: n })}>{lengthLabel(shoot.key, n, ticked)}</button>)}</div>
              <p className="rv-hint">{shoot.key === 'tour' ? 'One shot for every room you tick below, plus a closing shot.' : shoot.key === 'rundown' ? 'Three takes of about 20 seconds, read off the screen while you film.' : shoot.lengths.length > 1 ? 'A longer video shows more of the house.' : 'This video comes in one length.'}</p>
              <p className="rv-cap">Who’s on camera</p>
              {CAMERAS.filter((c) => cameraAllowed(shoot.key, c.key)).map((c) => (
                <button key={c.key} type="button" className="sb-card" aria-pressed={c.key === d.camera} onClick={() => patch({ camera: c.key })}>
                  <span className="rv-row"><b>{c.name}</b>{c.recommended && <em>Recommended</em>}</span>
                  <span>{c.key !== 'me' && kind !== 'house' ? CAMERA_LINES[c.key].replace('the house', kind === 'land' ? 'the land' : 'the home') : CAMERA_LINES[c.key]}</span>
                </button>
              ))}
              {shoot.key === 'tour' && (
                <>
                  <p className="rv-cap">Rooms to film · one shot each</p>
                  <div className="sb-pills" role="group" aria-label="Rooms to film">{rooms.map((r) => <button key={r} type="button" className="sb-pill" aria-pressed={d.rooms.includes(r)} onClick={() => tick(r)}>{roomName(r, kind)}</button>)}</div>
                  {d.length === 30 && ticked.length > 4 && <p className="rv-hint">A 30-second tour films the first four rooms you ticked.</p>}
                </>
              )}
              {SAYS_WHEN.includes(shoot.key) && (
                <label className="sb-label">{shoot.key === 'alert' ? 'Open house coming up? Day and time' : 'Open house day and time'}
                  <input className="sb-input" type="text" value={openTime} maxLength={160} placeholder="Saturday 1 to 4pm" onChange={(e) => setOpenTime(e.target.value)} />
                  <span className="rv-hint">Optional. Your video says it exactly as you type it, and never any other day or time.</span>
                </label>
              )}
            </div>
            <div className="sb-foot"><button type="button" className="sb-btn" onClick={() => void howNext()}>Next</button></div>
          </div>
        ) : step === 'story' && shoot ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">What do you tell buyers <b>about this house?</b></h1><p className="sb-sub">Optional. Your words go into the script.</p></div>
            <div className="sb-mid" style={{ alignItems: 'center' }}>
              <div className="sb-mic rv-mic"><button type="button" className={mic.listening ? 'on' : ''} aria-label={mic.listening ? 'Stop listening' : 'Start talking'} onClick={mic.toggle}><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg></button></div>
              {mic.listening && <div className={'sb-wave' + (mic.loud ? ' loud' : '') + (mic.on ? ' live' : '')} aria-hidden>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />)}</div>}
              <p className="sb-small">{!mic.listening ? 'Tap and say it' : mic.loud ? 'Listening. Tap to stop.' : mic.on ? 'Mic is on. Go ahead.' : 'Turning on your mic…'}</p>
              {mic.listening && mic.live && <p className="sb-heard" aria-live="polite">{mic.live}</p>}
              {!mic.listening && (
                <textarea className="sb-input rv-type" rows={typing || d.story ? 3 : 1} maxLength={600} value={d.story} aria-label="Or type it" placeholder={typing ? 'The kitchen gets the morning sun, and the oak out back is 80 years old.' : 'Or type it'} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => patch({ story: e.target.value })} />
              )}
              {note && <p className="rv-warn" role="status" style={{ alignSelf: 'stretch' }}>{note}</p>}
            </div>
            <div className="sb-foot">
              {/* Skip is a button of its own, above the main one, and both are always on screen (Candy, Dec 15 2026) */}
              <button type="button" className="sb-skip" disabled={mic.listening} onClick={() => { ev('rv_story_skip'); patch({ story: '' }); void write({ story: '' }) }}>Skip, use my listing only</button>
              {/* the main button is for the agent's own words, so it waits for some: with an empty box only Skip is live (Candy, Dec 15 2026: the two buttons read as the same thing) */}
              <button type="button" className="sb-btn" disabled={mic.listening || !d.story.trim()} onClick={() => void write()}>Add my words to the script</button>
            </div>
          </div>
        ) : step === 'script' && script && view ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Make it <b>sound like you</b></h1><p className="sb-sub">{shootByKey(script.shoot)?.name} · {script.length} sec · {TONES.find((t) => t.key === script.tone)?.name} · {view.shots.length} {unit}s</p></div>
            <div className="sb-mid top sb-lines">
              {view.shots.map((s, i) => {
                const on = i === li
                const locked = script.locks.includes(i)
                const busyHere = working === i
                return (
                  <div key={i} className="sb-card sb-linecard" style={{ cursor: 'default' }}>
                    <p className="src rv-row"><span>{Unit.toUpperCase()} {i + 1} OF {view.shots.length} · {s.room.toUpperCase()} · {s.seconds} SEC</span>{locked && <em>Locked</em>}</p>
                    {on && editing ? (
                      <>
                        {voiced && <label className="sb-do-edit" style={{ marginTop: 0 }}><span>What you say</span><textarea className="sb-input" rows={unit === 'take' ? 6 : 3} maxLength={600} aria-label={`Edit what you say on ${unit} ${i + 1}`} value={editing.line} onChange={(e) => setEditing({ ...editing, line: e.target.value })} /></label>}
                        <label className="sb-do-edit"><span>Words on screen</span><textarea className="sb-input" rows={2} maxLength={200} aria-label={`Edit the words on screen for ${unit} ${i + 1}`} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} /></label>
                      </>
                    ) : on && options ? (
                      <>{options.map((o) => <button key={o} type="button" className="sb-opt" disabled={busyHere} onClick={() => void keep(i, voiced ? { line: o } : { text: o }, 'funnier')}>{o}</button>)}<button type="button" className="sb-quiet" onClick={closeCard}>Keep mine</button></>
                    ) : (
                      <>
                        <b className="say">{voiced ? s.line : s.text}</b>
                        {voiced && <p className="sb-do"><span>Words on screen</span>{s.text}</p>}
                      </>
                    )}
                    {!(on && options) && <p className="sb-do"><span>What you film</span>{s.move}</p>}
                    {on && note && <p className="sb-err" style={{ marginTop: 10 }}>{note}</p>}
                    {!(on && options) && (
                      <div className="rv-three">
                        <button type="button" className="sb-white" style={{ color: '#8e1043', fontWeight: 700 }} disabled={locked || busyHere || (on && !!editing)} onClick={() => void funnier(i)}>{busyHere && !editing ? 'One moment…' : again}</button>
                        <button type="button" className="sb-white" disabled={locked || busyHere} onClick={() => editOrDone(i)}>{on && editing ? 'Done' : 'Edit'}</button>
                        <button type="button" className="sb-white" aria-pressed={locked} disabled={busyHere} onClick={() => void lock(i)}>{locked ? 'Unlock' : 'Lock'}</button>
                      </div>
                    )}
                  </div>
                )
              })}
              <p className="sb-note">Every fact comes from your listing or your own words. A locked {unit} stays as it is, also when you write the script again.</p>
            </div>
            <div className="sb-foot">
              <button type="button" className="sb-btn" disabled={!!editing || !!options || working !== null} onClick={() => void filmIt()}>Film it</button>
              <div className="sb-grid2">
                <button type="button" className="sb-quiet" disabled={working !== null} onClick={() => void write({ again: script.id })}>Write it again</button>
                <button type="button" className="sb-quiet" disabled={working !== null} onClick={() => { ev('rv_change_tone'); go(d.custom ? 'custom' : 'how') }}>{d.custom ? 'Change the video' : 'Change tone or length'}</button>
              </div>
            </div>
          </div>
        ) : step === 'agent' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">Your <b>end card</b></h1><p className="sb-sub">Shown at the end of every video you make, after the listing. Change it any time.</p></div>
            <div className="sb-mid top rv-sheet">
              {note && <p className="rv-warn" role="status">{note}</p>}
              <div className="rv-photo">
                {card.photo ? <img src={card.photo} alt="Your headshot or logo" /> : <span aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8.5" r="3.6" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg></span>}
                <div>
                  <label className="sb-white rv-file">{card.photo ? 'Change the picture' : 'Add a headshot or logo'}<input type="file" accept="image/*" hidden onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = '' }} /></label>
                  {card.photo && <button type="button" className="sb-link" onClick={() => setCard((c) => ({ ...c, photo: null }))}>Remove it</button>}
                </div>
              </div>
              {AGENT_FIELDS.map((f) => (
                <label key={f.key} className="sb-label">{f.label}
                  <input className="sb-input" type={f.key === 'phone' ? 'tel' : 'text'} value={card[f.key]} maxLength={f.max} placeholder={f.placeholder} autoComplete={f.key === 'name' ? 'name' : f.key === 'brokerage' ? 'organization' : f.key === 'phone' ? 'tel' : 'off'} onChange={(e) => setCard((c) => ({ ...c, [f.key]: e.target.value }))} />
                  {f.key === 'license' && <span className="rv-hint">Type it the way you show it in your ads.</span>}
                </label>
              ))}
            </div>
            <div className="sb-foot rv-foot">
              <button type="button" className="sb-btn" disabled={card.name.trim().length < 2} onClick={() => void saveCard()}>Save my end card</button>
              <button type="button" className="sb-quiet" onClick={() => { ev('rv_card_skip'); patch({ card_asked: true }); afterCard() }}>{hasCard(agent) ? 'Leave it as it is' : 'Not now'}</button>
            </div>
          </div>
        ) : step === 'film' && script && view ? (
          <RealtorFilm
            clipKey={clipKey(view, script.camera)} title={videoTitle(d.facts.address, script.shoot)} shots={view.shots} camera={script.camera} tone={script.tone} shoot={script.shoot}
            end={end} quick={!!d.quick_film}
            // no Shutap mark on any plan's video, as on small business: it is the agent's video; the plans differ by the end card
            marked={false}
            readyNote={(
              <div className="rv-ready">
                {!withCard && (free
                  ? <p>On Free, the end card shows your listing. Basic adds your name, brokerage, license number and phone. {price} a month. <Link to="/pricing" onClick={() => ev('rv_ready_cta')}>See Basic</Link></p>
                  : <p>This end card shows your listing. Add your name, brokerage, license number and phone under “my end card” to put them on your next video.</p>)}
                {!withCard && <p>Put your name and license number in your post. Your state’s ad rules may require it.</p>}
              </div>
            )}
            onMade={videoMade} onSaved={videoSaved}
            onDone={() => { if (made) { setGood('Your video is in My creations for 30 days. Post it while the listing is fresh.'); patch({ custom: false }); go('board') } else go('script') }} onBack={() => go('script')}
          />
        ) : step === 'gfilm' && d.guest ? (
          <RealtorFilm
            clipKey={clipKey({ shots: d.guest.shots }, d.guest.camera)} title={videoTitle(d.facts.address, d.guest.shoot)} shots={d.guest.shots} camera={d.guest.camera} tone={d.guest.tone} shoot={d.guest.shoot}
            end={end} quick guest marked={false}
            // sign in to save (Candy, Dec 16 2026): the video is made and played first; once signed in it is kept under the account, then saved
            saveGate={d.guest.claimed ? null : userId ? { label: claimNote ? 'Try again' : 'Saving to your account…', onAsk: () => void claim() } : { label: 'Sign in free to save your video', onAsk: () => { ev('rv_save_gate'); setAskSign(true) } }}
            onMade={(v) => { guestMade.current = v; setMade(true); if (claimedScript.current) videoMade(v, claimedScript.current) }} onSaved={videoSaved}
            onDone={() => { if (d.guest?.claimed) { if (made) setGood('Your video is in My creations for 30 days. Post it while the listing is fresh.'); patch({ guest: null }); go('board') } else go('sheet') }} onBack={() => go(d.guest?.claimed ? 'board' : 'sheet')}
          />
        ) : step === 'creations' ? (
          <div className="sb-screen">
            <div className="sb-head"><h1 className="sb-h1">My <b>creations</b></h1><p className="sb-sub">We keep each video for 30 days, then delete it. Download the ones you want to keep.</p></div>
            <div className="sb-mid top">
              {creations === null ? <p className="sb-note">One moment…</p> : !creations.length ? <p className="sb-note">No videos yet. Your next one will be kept here.</p> : creations.map((v) => (
                <div key={v.id} className="sb-card sb-made" style={{ cursor: 'default' }}>
                  <b>{v.title || 'Your video'}</b>
                  <span className={v.deletes.soon ? 'soon' : ''}>{v.deletes.text}</span>
                  <div className="sb-grid2">
                    <button type="button" className="sb-white" disabled={!v.url || busyId === v.id} onClick={() => void downloadCreation(v)}>{v.url ? (busyId === v.id ? 'One moment…' : 'Download') : 'Not kept here'}</button>
                    <button type="button" className="sb-white" disabled={busyId === v.id} onClick={() => void removeCreation(v)}>{askDelete === v.id ? 'Yes, delete it' : 'Delete'}</button>
                  </div>
                </div>
              ))}
              {note && <p className="sb-err">{note}</p>}
            </div>
            <div className="sb-foot"><p className="sb-note">Only you can see these. <a href="/privacy" style={{ color: 'inherit' }}>Privacy</a></p><button type="button" className="sb-quiet" onClick={() => go(d.id ? 'board' : 'link')}>Back</button></div>
          </div>
        ) : step === 'limit' ? (
          <div className="sb-screen">
            <div className="sb-head">{free ? <><h1 className="sb-h1">That’s your <b>3 free videos</b></h1><p className="sb-sub">They stay yours to download. Pick a plan to keep going.</p></> : <><h1 className="sb-h1">Today’s video <b>is done</b></h1><p className="sb-sub">A new one unlocks tomorrow. Your scripts will be here.</p></>}</div>
            <div className="sb-mid">
              {free && <div className="sb-card" aria-pressed="true" style={{ cursor: 'default' }}><b>Basic · {price} / month</b><span>1 new video every day, with your name, brokerage, license number and phone on the end card.</span></div>}
            </div>
            <div className="sb-foot">{free
              ? <><Link to="/pricing" className="sb-btn" onClick={() => ev('rv_limit_cta', { tier: 'free' })}>Choose Basic</Link><button type="button" className="sb-quiet" onClick={() => void openCreations()}>Not now</button></>
              : <><button type="button" className="sb-btn" onClick={() => void openCreations()}>My creations</button><button type="button" className="sb-quiet" onClick={() => go('board')}>Back to my listing</button></>}</div>
          </div>
        ) : step === 'crisis' ? (
          <div className="sb-screen">
            <div className="sb-mid">
              <div className="sb-crisis">
                <h1 className="sb-h1" style={{ fontSize: 22 }}><b>This sounds heavy. Talk to a person now, free, any hour.</b></h1>
                <ul><li>US: call or text 988</li><li>UK &amp; Ireland: Samaritans 116 123</li><li>US: text HOME to 741741</li><li>Elsewhere: findahelpline.com</li></ul>
              </div>
            </div>
          </div>
        ) : (
          // a screen whose pieces are not here (no video picked, no script): back to where they are picked
          <div className="sb-screen">
            <div className="sb-mid" style={{ alignItems: 'center' }}><p className="sb-note">Let’s pick that up again.</p></div>
            <div className="sb-foot"><button type="button" className="sb-btn" onClick={() => go(d.id ? 'video' : 'link')}>{d.id ? 'Pick your video' : 'Start with your listing'}</button></div>
          </div>
        )}
        {step === 'gfilm' && askSign && !d.guest?.claimed && (
          <div className="rv-gate" role="dialog" aria-modal="true" aria-label="Sign in to save your video">
            <div className="rv-gate-sheet">
              <p className="sb-eyebrow">FIRST 3 VIDEOS FREE</p>
              <h1 className="sb-h1">Sign in free to <b>save your video</b></h1>
              {userId ? <><LoadingDots label="Saving to your account" />{claimNote && <><p className="rv-warn" role="status">{claimNote}</p><button type="button" className="sb-btn" onClick={() => void claim()}>Try again</button></>}</> : (
                <div className="sb-si-in"><SignInButtons where="realtors_video" onBefore={() => rememberReturnTo(RV_PATH)} onSignedIn={() => {}} /></div>
              )}
              <ul className="sb-si-trust">
                <li>No card needed</li>
                <li>Your shots stay on this phone</li>
              </ul>
              <SignInLegal />
              <button type="button" className="sb-quiet" onClick={() => setAskSign(false)}>Not now</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
