// Shutap for small business on a computer. Nothing is made or filmed on a
// computer, so this is the page that explains it and sends the owner to their
// phone: an introduction with the screen-by-screen demo and a code to scan,
// the six screens with what to do on each, how it differs from AI video
// tools, and what an owner can count on. Admins can carry on here to test.
import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { trackEvent } from '@/lib/tracking'
import { SB_COUNT_ON, SB_REAL_INTRO, SB_REAL_NOTE, SB_REAL_SOURCES, SB_REAL_STATS, SB_SCREENS, SB_VERSUS } from '@/lib/shops/page-copy'
import { SB_DEMO_SCREENS } from '@/pages/home/sb/demoScreens'
import { DemoWalk } from './DemoWalk'
import { Benefits } from './Benefits'

const PHONE_URL = 'https://shutap.com/smallbusiness?utm_source=desktop&utm_medium=qr'

const Tick = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

/** The code that opens the page on a phone, carrying a typed name and city over. */
function PhoneCode({ size, name, city }: { size: number; name: string; city: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let url = PHONE_URL
    if (name) url += `&name=${encodeURIComponent(name)}`
    if (city) url += `&city=${encodeURIComponent(city)}`
    if (ref.current) QRCode.toCanvas(ref.current, url, { width: size, margin: 1, color: { dark: '#1d1a22', light: '#ffffff' } }).catch(() => {})
  }, [name, city, size])
  return <canvas ref={ref} width={size} height={size} aria-label="Code to open shutap.com/smallbusiness on your phone" />
}

export function DeskGate({ admin, onContinue, name = '', city = '', early = false }: { admin: boolean; onContinue: () => void; name?: string; city?: string; /** the copy shown while the page loads: not counted as a view, and its headline is not a second h1 */ early?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!early) void trackEvent('sb_desk_view', { product: 'smallbusiness' }) }, [early])
  // the screens drawn in the step-by-step section play their clips, muted
  useEffect(() => { root.current?.querySelectorAll<HTMLVideoElement>('.sbd-shot video').forEach((v) => { v.muted = true; v.loop = true; void v.play().catch(() => {}) }) }, [])
  return (
    <div className={early ? 'sb sbd sb-pre-desk' : 'sb sbd'} data-ph-private ref={root}>
      <section className="sbd-hero">
        <div className="sbd-wrap sbd-hero-in">
          <div className="sbd-hero-txt">
            <p className="sbd-eye">SHUTAP FOR SMALL BUSINESS</p>
            {early ? <p className="sbd-h1">The <b>creative team</b> your small business doesn’t have.</p> : <h1 className="sbd-h1">The <b>creative team</b> your small business doesn’t have.</h1>}
            <p className="sbd-lead">Say one thing that happened at work today. Shutap drafts three funny skits about your own business, shows you what to say and film for each shot, and joins your clips into one finished video.</p>
            <ul className="sbd-ticks">
              <li><span><Tick /></span>You or your team on camera. No AI actors.</li>
              <li><span><Tick /></span>Three skits about your own business, every day.</li>
              <li><span><Tick /></span>One vertical video, ready for TikTok and Instagram.</li>
            </ul>
            <div className="sbd-go">
              <PhoneCode size={124} name={name} city={city} />
              <div>
                <h2>Start on your phone</h2>
                <p>You film with your phone’s camera, so it runs there. Point your camera at the code, or type <b>shutap.com/smallbusiness</b>.</p>
                <p className="free">First 3 videos free · no card</p>
              </div>
            </div>
            {admin && <button type="button" className="sb-quiet" style={{ justifyContent: 'flex-start', padding: 0 }} onClick={() => { void trackEvent('sb_desk_continue', { product: 'smallbusiness' }); onContinue() }}>Admin: continue on this computer</button>}
          </div>
          <div className="sbd-demo">
            <DemoWalk size={1.1} />
          </div>
        </div>
        <nav className="sbd-wrap sbd-jump" aria-label="On this page">
          <a href={early ? '#benefits-early' : '#benefits-desk'}>What it does</a><a href="#screens">How it works</a><a href="#real">Real, not AI-made</a><a href="#count">What you can count on</a><a href="#views">More views</a><a href="#faq">Questions</a><a href="#about">About</a>
        </nav>
      </section>

      <div className="sbd-wrap sbd-ben"><Benefits id={early ? 'benefits-early' : 'benefits-desk'} /></div>

      <section id="screens" className="sbd-sec">
        <div className="sbd-wrap">
          <p className="sbd-eye">HOW IT WORKS</p>
          <h2 className="sbd-h2">Six screens, from your day to a finished video</h2>
          <p className="sbd-sub">Everything happens in your phone’s browser. There is no app to download and nothing to edit.</p>
          <ol className="sbd-shots">
            {SB_SCREENS.map((x, i) => (
              <li key={x.title}>
                <div className="sbd-shot shp-home" aria-hidden="true"><div className="x-sbrow" dangerouslySetInnerHTML={{ __html: SB_DEMO_SCREENS[i] ?? '' }} /></div>
                <div className="sbd-shot-txt"><b>{i + 1}</b><div><h3>{x.title}</h3><p>{x.body}</p></div></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="real" className="sbd-sec alt">
        <div className="sbd-wrap">
          <p className="sbd-eye">REAL, NOT AI-MADE</p>
          <h2 className="sbd-h2">Your customers see you, not an AI actor</h2>
          <p className="sbd-sub">{SB_REAL_INTRO}</p>
          <div className="sbd-vs" role="table" aria-label="AI video tools compared with Shutap for small business">
            <div className="row head" role="row"><span role="columnheader" /><span role="columnheader">AI video tools</span><span role="columnheader" className="us">Shutap for small business</span></div>
            {SB_VERSUS.map((r) => <div className="row" role="row" key={r.what}><span role="rowheader">{r.what}</span><span role="cell">{r.ai}</span><span role="cell" className="us"><i><Tick /></i>{r.us}</span></div>)}
          </div>
          <div className="sbd-stats">
            {SB_REAL_STATS.map((x) => <div key={x.n}><b>{x.n}</b><p>{x.what}</p><small>{x.from}</small></div>)}
          </div>
          <p className="sbd-src">{SB_REAL_NOTE} Sources: {SB_REAL_SOURCES.map((x, i) => <span key={x.href}>{i > 0 && '; '}<a href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a> ({x.date})</span>)}. The Animoto survey covered just over 450 US consumers and marketers.</p>
        </div>
      </section>

      <section id="count" className="sbd-sec">
        <div className="sbd-wrap">
          <p className="sbd-eye">WHAT YOU CAN COUNT ON</p>
          <h2 className="sbd-h2">Plain terms, before you film anything</h2>
          <div className="sbd-count">
            {SB_COUNT_ON.map((x) => <article key={x.title}><span><Tick /></span><h3>{x.title}</h3><p>{x.body}</p></article>)}
          </div>
        </div>
      </section>
    </div>
  )
}

/** A computer: a fine pointer that can hover, and a wide screen. */
export function isDesk(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches && window.innerWidth >= 900
}
