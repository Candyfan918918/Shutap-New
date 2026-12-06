// Shutap for Realtors, the video product (Dec 6 2026, slice 6): the demo on
// the first screen and on the computer page. The product's own screens, one
// at a time, in the order an agent meets them, with a sample listing.
//
// The three clips are AI illustrations Candy supplied on Dec 5 2026 ("use
// those house touring for your demos"). They are never shown as a real
// agent, a real home or a customer: every place the demo appears carries
// RV_DEMO_NOTE, which says what they are.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RV_DEMO_STEPS } from '@/lib/realtors/video/page-copy'

const CLIP = (name: string) => ({ src: `/home/realtors/${name}.mp4`, poster: `/home/realtors/${name}.jpg` })
const TALKING = CLIP('tour-agent-talking')
const ROOM = CLIP('tour-living-room')
const WALKING = CLIP('tour-agent-walking')

const Clip = ({ clip }: { clip: { src: string; poster: string } }) => <video src={clip.src} poster={clip.poster} muted loop playsInline preload="none" aria-hidden="true" />
const Rec = () => <span className="rvd-rec" aria-hidden="true"><i /></span>

/** The screens, drawn small: each is the real screen with the sample listing. */
const SCREENS: { step: number; hold: number; body: ReactNode }[] = [
  { step: 0, hold: 1600, body: (
    <div className="rvd-page">
      <p className="rvd-h">Paste <b>your listing link</b></p>
      <p className="rvd-sub">Zillow, Redfin, Realtor.com or your brokerage page.</p>
      <p className="rvd-input">zillow.com/homedetails/412-Alder…</p>
      <p className="rvd-btn">Read my listing</p>
    </div>
  ) },
  { step: 1, hold: 2000, body: (
    <div className="rvd-page">
      <p className="rvd-h">Is this <b>the listing?</b></p>
      <div className="rvd-grid"><p className="wide"><span>Address</span>412 Alder Lane</p><p><span>Price</span>$2,480,000</p><p><span>Beds</span>4</p><p><span>Baths</span>3</p><p><span>Home size</span>2,310 sq ft</p></div>
      <p className="rvd-chips"><i>Original hardwood</i><i>Heritage oak</i><i>Kitchen redone 2021</i></p>
      <p className="rvd-btn">Yes, that’s it</p>
    </div>
  ) },
  { step: 2, hold: 1800, body: (
    <div className="rvd-page">
      <p className="rvd-h">Pick <b>your video</b></p>
      <p className="rvd-sub">Just listed</p>
      <p className="rvd-card"><b>Quick reveal</b><em>15 sec · 3 shots</em></p>
      <p className="rvd-card on"><b>The tour</b><em>60 sec · 8 shots</em></p>
      <p className="rvd-card"><b>The full rundown</b><em>60 sec · 3 takes</em></p>
    </div>
  ) },
  { step: 3, hold: 2600, body: (
    <div className="rvd-page">
      <p className="rvd-h">Make it <b>sound like you</b></p>
      <div className="rvd-line">
        <p className="k">SHOT 2 OF 8 · LIVING ROOM · 8 SEC</p>
        <p className="say">Original hardwood and a fireplace. The two things every buyer asks for, right before asking about closets.</p>
        <p className="acts"><i className="hot">Funnier</i><i>Edit</i><i>Lock</i></p>
      </div>
      <div className="rvd-line">
        <p className="k">SHOT 3 OF 8 · KITCHEN · 8 SEC</p>
        <p className="say">The kitchen was redone in 2021, so it is newer than my headshot.</p>
      </div>
    </div>
  ) },
  { step: 4, hold: 3000, body: (
    <div className="rvd-cam">
      <Clip clip={TALKING} />
      <div className="rvd-glass"><p className="k">Shot 1 of 8 · Front door · 8 sec</p><p className="say"><span>Say</span>Welcome to 412 Alder Lane. I practiced this walk so I would not trip on camera.</p></div>
      <Rec />
    </div>
  ) },
  { step: 4, hold: 3000, body: (
    <div className="rvd-cam">
      <Clip clip={ROOM} />
      <div className="rvd-glass"><p className="k">Shot 2 of 8 · Living room · 8 sec</p><p className="say"><span>Say</span>Original hardwood and a fireplace. The two things every buyer asks for.</p></div>
      <Rec />
    </div>
  ) },
  { step: 5, hold: 3000, body: (
    <div className="rvd-page">
      <p className="rvd-h">Your video <b>is ready</b></p>
      <div className="rvd-video"><Clip clip={WALKING} /><p className="words">JUST LISTED</p></div>
      <p className="rvd-btn">Save to your phone</p>
    </div>
  ) },
]

/** One of the demo's screens on its own, for the step-by-step rows. */
export function DemoScreen({ at, scale = 0.62 }: { at: number; scale?: number }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.querySelectorAll('video').forEach((v) => { v.muted = true; void v.play().catch(() => {}) }) }, [])
  return (
    <div className="rvd-stage still" style={{ width: 236 * scale, height: 492 * scale }} ref={box} aria-hidden="true">
      <div className="rvd-one" style={{ transform: `scale(${scale})` }}>{SCREENS[at]?.body}</div>
    </div>
  )
}

/** The walk: the screens one at a time. On a phone it sizes itself to the
 *  room the first screen leaves; a computer passes a fixed size. */
export function RvDemo({ size }: { size?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(4)
  const [k, setK] = useState(size ?? 0.7)
  useEffect(() => {
    const el = box.current
    if (!el || size) return
    const fit = () => setK(Math.max(0.36, Math.min(1, (el.clientHeight - 44) / 492)))
    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [size])
  useEffect(() => {
    const t = window.setTimeout(() => setAt((i) => (i + 1) % SCREENS.length), SCREENS[at]!.hold)
    box.current?.querySelectorAll<HTMLElement>('.rvd-one').forEach((one, i) => one.querySelectorAll('video').forEach((v) => { v.muted = true; if (i === at) void v.play().catch(() => {}); else v.pause() }))
    return () => window.clearTimeout(t)
  }, [at])
  const step = SCREENS[at]!.step
  return (
    <div className="rvd-walk" ref={box} aria-label="How it works, screen by screen, with a sample listing">
      <div className="rvd-stage" style={{ width: 236 * k, height: 492 * k }}>
        {SCREENS.map((s, i) => {
          // the showing screen sits in the middle, the one before it has slid off to the left, the rest wait on the right
          const d = (i - at + SCREENS.length) % SCREENS.length
          const x = d === 0 ? 0 : d === SCREENS.length - 1 ? -420 : 420
          return <div key={i} className="rvd-one" data-on={d === 0} style={{ transform: `translateX(${x}px) scale(${k})` }}>{s.body}</div>
        })}
      </div>
      <p className="rvd-cap"><b>{step + 1}</b>{RV_DEMO_STEPS[step]}<span className="dots" aria-hidden="true">{RV_DEMO_STEPS.map((_, i) => <i key={i} data-on={i === step} />)}</span></p>
    </div>
  )
}
