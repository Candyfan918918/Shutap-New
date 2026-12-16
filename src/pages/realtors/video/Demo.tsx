// Shutap for Realtors, the video product: the demo on the first screen and
// on the computer page.
//
// Dec 6 2026 (Candy: "I don't think this is actual demo, teleprompter and
// shooting directions are more thorough … use a real zillow or redfin link
// with corresponding real listing data for the demo"): the demo is no longer
// a drawing of the product. Every screen here is the product's own screen:
// the same markup and the same style sheet as the flow (Flow.tsx) and the
// camera (Film.tsx), at a phone's size and scaled down, with the product's
// own words (words.ts), its own shot list and its own filming directions
// (shotPlan, filmPlan and shotGuide run on the demo script). When a real
// screen changes, change it here too.
//
// The listing is real (demo-listing.ts): its link, and the facts its page
// gives. The two scripts were written by hand to the product's rules and are
// checked by the product's own checks in the test.
//
// The three clips are AI illustrations Candy supplied on Dec 5 2026 ("use
// those house touring for your demos"). They stand in for the phone's camera.
// They are never shown as a real agent, as this home or as a customer: every
// place the demo appears carries RV_DEMO_NOTE, which says what they are.
//
// Nothing in the demo can be tapped or typed in: it is inert and hidden from
// screen readers, which get the caption under it.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DEMO_FACTS, DEMO_HOST, DEMO_LINK, DEMO_ROOMS, DEMO_RUNDOWN, DEMO_RUNDOWN_ASK, DEMO_SHEET, DEMO_TOUR, DEMO_TOUR_ASK } from '@/lib/realtors/video/demo-listing'
import { FACT_FIELDS } from '@/lib/realtors/video/facts'
import { facingFor, prompterFor } from '@/lib/realtors/video/film'
import { filmPlan, shotGuide } from '@/lib/realtors/video/guide'
import { RV_DEMO_STEPS } from '@/lib/realtors/video/page-copy'
import type { Script, ScriptAsk } from '@/lib/realtors/video/script'
import { CAMERAS, ROOMS, TONES, lengthLabel, shootByKey, shootsFor } from '@/lib/realtors/video/shoots'
import { CAMERA_LINES, SHOOT_LINES, TONE_LINES } from '@/lib/realtors/video/words'
import { PLANS, usd } from '@/lib/pricing'
import '@/pages/smallbusiness/smallbusiness.css'
import './video.css'
// the demo's own frame and motion (.rvd-*), so it can be shown outside the realtors page too
import './page.css'

/** The demo phone: the size the real screens are laid out at, before scaling. */
const W = 390
const H = 812
/** The box every demo screen is drawn in (the old drawn demo's size, kept so the page's layout does not move). */
const BOX_W = 236
const BOX_H = 492

const CLIP = (name: string) => ({ src: `/home/realtors/${name}.mp4`, poster: `/home/realtors/${name}.jpg` })
const TALKING = CLIP('tour-agent-talking')
const ROOM = CLIP('tour-living-room')
const WALKING = CLIP('tour-agent-walking')
type ClipSrc = { src: string; poster: string }
const Clip = ({ clip }: { clip: ClipSrc }) => <video src={clip.src} poster={clip.poster} muted loop playsInline preload="none" />

const BackIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
const FlipIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9a8 8 0 0 1 14-3l2 2" /><path d="M20 4v4h-4" /><path d="M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M4 20v-4h4" /></svg>

/** A screen of the flow, as the flow frames it. `roll` is how far the middle
 *  scrolls while the screen shows, for the screens longer than a phone. */
function Page({ children, back = true }: { children: ReactNode; back?: boolean }) {
  return (
    <div className="sb rv rvd-real">
      <div className="sb-phone">
        <div className="sb-top">{back ? <button type="button" className="sb-back"><BackIcon /></button> : <span />}</div>
        <div className="sb-screen">{children}</div>
      </div>
    </div>
  )
}
/** The middle of a screen longer than a phone: it scrolls while the screen shows, as far as it overflows (measured once it is laid out). */
const Roll = ({ children }: { children: ReactNode }) => <div className="rvd-roll">{children}</div>

const TOUR = shootByKey('tour')!
const TOUR_PICK = { camera: DEMO_TOUR_ASK.camera, tone: DEMO_TOUR_ASK.tone, shoot: DEMO_TOUR_ASK.shoot }
const RUNDOWN_PICK = { camera: DEMO_RUNDOWN_ASK.camera, tone: DEMO_RUNDOWN_ASK.tone, shoot: DEMO_RUNDOWN_ASK.shoot }
const PLAN = filmPlan(DEMO_TOUR.shots, TOUR_PICK)
const up = (s: string) => s.toUpperCase()

/** The camera screen (Film.tsx, phase "film"), for one shot of a script. */
function Camera({ clip, script, ask, at, recording = false, left = 0 }: { clip: ClipSrc; script: Script; ask: ScriptAsk; at: number; recording?: boolean; left?: number }) {
  const shot = script.shots[at]!
  const total = script.shots.length
  const unit = ask.shoot === 'rundown' ? 'take' : 'shot'
  const Unit = unit === 'take' ? 'Take' : 'Shot'
  const pick = ask.shoot === 'rundown' ? RUNDOWN_PICK : TOUR_PICK
  const facing = facingFor(shot.move, ask.camera)
  const guide = shotGuide(shot, at, total, pick, facing)
  const say = prompterFor(shot)
  const prompter = ask.shoot === 'rundown'
  return (
    <div className="sb rv rvd-real">
      <div className="sb-full rv-full">
        <Clip clip={clip} />
        <div className="sb-full-top">
          <button type="button" className="sb-glass sb-round"><BackIcon /></button>
          <div className="sb-glass sb-brief">
            {/* on a phone this panel scrolls when the directions are longer than it; here it scrolls by itself */}
            <Roll>
              <p className="n">{Unit} {at + 1} of {total} · {shot.room} · {shot.seconds} sec</p>
              {!prompter && <p className="say"><span>{say.label}</span>{say.words}</p>}
              {prompter && (
                <>
                  <p className="rv-read">Read</p>
                  <div className={`rv-prompter${recording ? ' rolling' : ''}`}><p>{say.words}</p></div>
                  {!recording && <div className="rv-pace">{['Slower', 'Normal', 'Faster'].map((n, i) => <button key={n} type="button" aria-pressed={i === 1}>{n}</button>)}</div>}
                </>
              )}
              {!(prompter && recording) && <p className="rv-how">{guide.how}</p>}
              {!(prompter && recording) && <p className="act">{shot.move}</p>}
              {!recording && <ul className="rv-tips">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
              {!recording && <button type="button" className="rv-tips-toggle">Hide tips</button>}
            </Roll>
          </div>
          <button type="button" className="sb-glass sb-round"><FlipIcon /></button>
        </div>
        <div className="sb-full-bottom">
          <p className={`sb-glass sb-status${recording ? ' rec' : ''}`}>{recording ? `Recording · ${left}s` : `Tap to record · up to ${shot.seconds}s · Don’t film people, family photos or the neighbors’ houses.`}</p>
          <div className="sb-rec-row">
            <div className="sb-glass rv-dots">{script.shots.map((_, k) => <span key={k} className={k < at ? 'on' : k === at ? 'now' : ''} />)}</div>
            <div className="sb-rec-wrap">
              <button type="button" className={`sb-rec${recording ? ' on' : ''}`} />
              {recording && <svg className="sb-count" viewBox="0 0 76 76"><circle cx="38" cy="38" r="35" style={{ animationDuration: `${shot.seconds}s` }} /></svg>}
            </div>
            <button type="button" className="sb-glass sb-redo" disabled={recording || at === 0}>Edit shots</button>
          </div>
          <p className="sb-glass sb-status quiet">{at ? `${total - at} more to film` : `Film all ${total} ${unit}s first`}</p>
        </div>
      </div>
    </div>
  )
}

/** The screens, in the order an agent meets them. Each is the real screen
 *  with the demo listing. `step` is its caption (RV_DEMO_STEPS); `cap`
 *  replaces the caption for one screen. */
const SCREENS: { step: number; hold: number; cap?: string; body: ReactNode }[] = [
  // "Paste your listing link"
  { step: 0, hold: 2600, body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Paste <b>your listing link</b></h1><p className="sb-sub">Zillow, Redfin, Realtor.com or your brokerage page.</p></div>
      <div className="sb-mid">
        <label className="sb-label">Listing link
          <input className="sb-input" type="text" readOnly tabIndex={-1} value={DEMO_LINK} />
        </label>
        <div className="rv-tip">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3" /><path d="M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
          <p>In the Zillow or Redfin app, tap <b>Share</b>, then <b>Copy link</b>, and paste it here.</p>
        </div>
      </div>
      <div className="sb-foot">
        <button type="button" className="sb-btn">Read my listing</button>
        <button type="button" className="sb-quiet">No link yet? Paste the text or type it in</button>
      </div>
    </Page>
  ) },
  // "Is this the listing?"
  { step: 1, hold: 4600, body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Is this <b>the listing?</b></h1><p className="sb-sub">Tap any box to change it. Your script uses only what’s here.</p></div>
      <div className="sb-mid top rv-sheet">
        <Roll>
          <p className="rv-from">Read from {DEMO_HOST}</p>
          <div className="rv-grid">
            {FACT_FIELDS.filter((f) => f.key !== 'open_house').map((f) => (
              <label key={f.key} className={`sb-label${f.wide ? ' wide' : ''}`}>{f.label}
                <input className="sb-input" type="text" readOnly tabIndex={-1} value={DEMO_FACTS[f.key]} />
              </label>
            ))}
          </div>
          <section className="rv-group">
            <p className="sb-small">Your videos can mention</p>
            <p className="sb-note" style={{ textAlign: 'left' }}>From the listing’s own words. Tap any that are wrong to remove them.</p>
            <div className="sb-pills">{DEMO_SHEET.details.map((k) => <button key={k} type="button" className="sb-pill" style={{ minHeight: 40, fontSize: 14 }}>{k}<span style={{ color: '#8a8490', fontSize: 17 }}>×</span></button>)}</div>
          </section>
        </Roll>
      </div>
      <div className="sb-foot rv-foot"><button type="button" className="sb-btn">Yes, that’s it</button></div>
    </Page>
  ) },
  // "Pick your video"
  { step: 2, hold: 2800, body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Pick <b>your video</b></h1><p className="sb-sub">Just listed · what agents post at this stage.</p></div>
      <div className="sb-mid top">
        {shootsFor('listed').map((s) => (
          <button key={s.key} type="button" className="sb-card" aria-pressed={s.key === 'tour'}>
            <b>{s.name}</b>
            <span>{SHOOT_LINES[s.key]}</span>
            <span className="rv-secs"><em>{lengthLabel(s.key, s.lengths[0])}</em>{s.lengths.length > 1 && <i>or {s.lengths[1]} sec</i>}</span>
          </button>
        ))}
      </div>
      <div className="sb-foot"><button type="button" className="sb-quiet">Change the status</button></div>
    </Page>
  ) },
  // "Make it yours"
  { step: 2, hold: 3800, body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Make it <b>yours</b></h1><p className="sb-sub">{TOUR.name}</p></div>
      <div className="sb-mid top rv-how-pick">
        <Roll>
          <p className="rv-cap">Tone</p>
          <div className="sb-pills">{TONES.map((t) => <button key={t.key} type="button" className="sb-pill" aria-pressed={t.key === DEMO_TOUR_ASK.tone}>{t.name}</button>)}</div>
          <p className="rv-hint">{TONE_LINES[DEMO_TOUR_ASK.tone]}</p>
          <p className="rv-cap">Length</p>
          <div className="sb-pills">{[...TOUR.lengths].sort((a, b) => a - b).map((n) => <button key={n} type="button" className="sb-pill" aria-pressed={n === DEMO_TOUR_ASK.length}>{lengthLabel('tour', n, DEMO_ROOMS)}</button>)}</div>
          <p className="rv-hint">One shot for every room you tick below, plus a closing shot.</p>
          <p className="rv-cap">Who’s on camera</p>
          {CAMERAS.map((c) => (
            <button key={c.key} type="button" className="sb-card" aria-pressed={c.key === DEMO_TOUR_ASK.camera}>
              <span className="rv-row"><b>{c.name}</b>{c.recommended && <em>Recommended</em>}</span>
              <span>{CAMERA_LINES[c.key]}</span>
            </button>
          ))}
          <p className="rv-cap">Rooms to film · one shot each</p>
          <div className="sb-pills">{ROOMS.map((r) => <button key={r.key} type="button" className="sb-pill" aria-pressed={DEMO_ROOMS.includes(r.key)}>{r.name}</button>)}</div>
        </Roll>
      </div>
      <div className="sb-foot"><button type="button" className="sb-btn">Next</button></div>
    </Page>
  ) },
  // "Make it sound like you"
  { step: 3, hold: 5000, body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Make it <b>sound like you</b></h1><p className="sb-sub">{TOUR.name} · {DEMO_TOUR_ASK.length} sec · Funny · {DEMO_TOUR.shots.length} shots</p></div>
      <div className="sb-mid top sb-lines">
        <Roll>
          {DEMO_TOUR.shots.slice(0, 4).map((s, i) => (
            <div key={i} className="sb-card sb-linecard" style={{ cursor: 'default' }}>
              <p className="src rv-row"><span>SHOT {i + 1} OF {DEMO_TOUR.shots.length} · {up(s.room)} · {s.seconds} SEC</span></p>
              <b className="say">{s.line}</b>
              <p className="sb-do"><span>Words on screen</span>{s.text}</p>
              <p className="sb-do"><span>What you film</span>{s.move}</p>
              <div className="rv-three">
                <button type="button" className="sb-white" style={{ color: '#8e1043', fontWeight: 700 }}>Funnier</button>
                <button type="button" className="sb-white">Edit</button>
                <button type="button" className="sb-white">Lock</button>
              </div>
            </div>
          ))}
        </Roll>
      </div>
      <div className="sb-foot">
        <button type="button" className="sb-btn">Film it</button>
        <div className="sb-grid2"><button type="button" className="sb-quiet">Write it again</button><button type="button" className="sb-quiet">Change tone or length</button></div>
      </div>
    </Page>
  ) },
  // "Before you film"
  { step: 4, hold: 4600, cap: 'Before you film: what to get ready', body: (
    <Page>
      <div className="sb-head"><h1 className="sb-h1">Before <b>you film</b></h1><p className="sb-sub">{PLAN.summary}</p></div>
      <div className="sb-mid top rv-plan">
        <Roll>
          <div className="sb-card" style={{ cursor: 'default' }}>
            <b>Get ready</b>
            <ul className="rv-list">{PLAN.prep.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
          <div className="sb-card" style={{ cursor: 'default' }}>
            <b>Your shots, in order</b>
            <ol className="rv-shots">{PLAN.shots.map((s) => <li key={s.n}><span className="n">{s.n}</span><span className="w"><b>{s.room} · {s.seconds} sec</b>{s.move}</span></li>)}</ol>
          </div>
        </Roll>
      </div>
      <div className="sb-foot">
        <button type="button" className="sb-btn">Turn on camera and mic</button>
        <button type="button" className="sb-quiet">My phone didn’t ask</button>
      </div>
    </Page>
  ) },
  // the camera, shot 1: the line, how to say it, what to film and the tips
  { step: 4, hold: 5200, body: <Camera clip={TALKING} script={DEMO_TOUR} ask={DEMO_TOUR_ASK} at={0} /> },
  // the camera, shot 2, recording: only the line and what to film are left
  { step: 4, hold: 3600, cap: 'While you record, the tips step aside', body: <Camera clip={ROOM} script={DEMO_TOUR} ask={DEMO_TOUR_ASK} at={1} recording left={6} /> },
  // the teleprompter: a take of The full rundown, recording
  { step: 4, hold: 6400, cap: 'The full rundown scrolls like a teleprompter', body: <Camera clip={TALKING} script={DEMO_RUNDOWN} ask={DEMO_RUNDOWN_ASK} at={0} recording left={14} /> },
  // "Your video is ready"
  { step: 5, hold: 3600, body: (
    <Page back={false}>
      <div className="sb-head"><h1 className="sb-h1">Your video <b>is ready</b></h1></div>
      <div className="sb-mid top">
        <div className="sb-cam"><Clip clip={WALKING} /><p className="rvd-words">{DEMO_TOUR.shots[0]!.text}</p></div>
        <div className="rv-ready">
          <p>On Free, the end card shows your listing. Basic adds your name, brokerage, license number and phone. {usd(PLANS.basic.amount)} a month. <a>See Basic</a></p>
          <p>Save it to your phone, then upload it where you post and let the platform assign music to you.</p>
          <p>Put your name and license number in your post. Your state’s ad rules may require it.</p>
        </div>
      </div>
      <div className="sb-foot">
        <button type="button" className="sb-btn" style={{ fontSize: 16 }}>Save to your phone</button>
        <button type="button" className="sb-quiet">Not now</button>
      </div>
    </Page>
  ) },
]
/** The screens by name, for the page's three steps. */
export const DEMO_AT = { link: 0, sheet: 1, pick: 2, yours: 3, script: 4, plan: 5, shot: 6, recording: 7, prompter: 8, ready: 9 } as const
const FIRST = DEMO_AT.shot

/** One real screen at a phone's size, scaled into the demo's box. */
function Screen({ i, on, style }: { i: number; on: boolean; style?: CSSProperties }) {
  const one = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const roll = one.current?.querySelector<HTMLElement>('.rvd-roll')
    const mid = roll?.parentElement
    if (!roll || !mid) return
    // sizes here are the phone's own, before the scale
    const measure = () => { const cs = getComputedStyle(mid); const room = mid.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom); roll.style.setProperty('--roll', `-${Math.max(0, roll.scrollHeight - room)}px`) }
    measure()
    const t = window.setTimeout(measure, 1500)
    return () => window.clearTimeout(t)
  }, [])
  return <div className="rvd-one" ref={one} data-on={on} style={style}><div className="rvd-fit" style={{ width: W, height: H, transform: `scale(${BOX_W / W})` }}>{SCREENS[i]!.body}</div></div>
}
const playOnly = (box: HTMLElement | null, at: number) => box?.querySelectorAll<HTMLElement>('.rvd-one').forEach((one, i) => one.querySelectorAll('video').forEach((v) => { v.muted = true; if (i === at) void v.play().catch(() => {}); else v.pause() }))

/** A few of the demo's screens on their own, for the step-by-step rows: the
 *  first shows, and with more than one they take turns. */
export function DemoScreen({ at, scale = 0.86 }: { at: readonly number[]; scale?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    playOnly(box.current, 0)
    if (at.length < 2) return
    const t = window.setTimeout(() => setN((x) => (x + 1) % at.length), SCREENS[at[n]!]!.hold + 600)
    return () => window.clearTimeout(t)
  }, [n, at])
  // one screen at a time (never two stacked): the next one fades in
  return (
    <div className="rvd-stage still" style={{ width: BOX_W * scale, height: BOX_H * scale }} ref={box} aria-hidden="true" inert>
      <Screen key={at[n]} i={at[n]!} on style={{ transform: `scale(${scale})` }} />
    </div>
  )
}

/** The walk: the screens one at a time. On a phone it sizes itself to the
 *  room the first screen leaves; a computer passes a fixed size. */
export function RvDemo({ size }: { size?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<number>(FIRST)
  const [k, setK] = useState(size ?? 0.7)
  useEffect(() => {
    const el = box.current
    if (!el || size) return
    // Dec 15 2026: on short phones (ChatGPT's in-app browser leaves ~630 px)
    // the caption wraps to two lines and the old fixed 44 px allowance plus a
    // 0.36 floor made the demo spill over the headline and under the button.
    // Now the caption's real height is taken off, and the floor is lower.
    const fit = () => {
      const cap = el.querySelector<HTMLElement>('.rvd-cap')?.offsetHeight ?? 22
      setK(Math.max(0.28, Math.min(1.2, (el.clientHeight - cap - 8 - 12) / BOX_H)))
    }
    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [size])
  useEffect(() => {
    const t = window.setTimeout(() => setAt((i) => (i + 1) % SCREENS.length), SCREENS[at]!.hold)
    playOnly(box.current, at)
    return () => window.clearTimeout(t)
  }, [at])
  const now = SCREENS[at]!
  return (
    <div className="rvd-walk" ref={box} aria-label="How it works, screen by screen: the product’s own screens with a real listing">
      <div className="rvd-stage" style={{ width: BOX_W * k, height: BOX_H * k }} aria-hidden="true" inert>
        {SCREENS.map((_, i) => {
          // the showing screen sits in the middle, the one before it has slid off to the left, the rest wait on the right
          const d = (i - at + SCREENS.length) % SCREENS.length
          const x = d === 0 ? 0 : d === SCREENS.length - 1 ? -420 : 420
          return <Screen key={i} i={i} on={d === 0} style={{ transform: `translateX(${x}px) scale(${k})` }} />
        })}
      </div>
      <p className="rvd-cap"><b>{now.step + 1}</b>{now.cap ?? RV_DEMO_STEPS[now.step]}<span className="dots" aria-hidden="true">{RV_DEMO_STEPS.map((_, i) => <i key={i} data-on={i === now.step} />)}</span></p>
    </div>
  )
}
