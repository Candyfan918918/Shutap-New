// Shutap for Realtors on a computer (Dec 6 2026, slice 6). Nothing is made
// or filmed on a computer, so this is the page that explains it and sends
// the agent to their phone: the headline, one sentence that says what it is,
// a code to scan, the screen-by-screen demo, then the same sections a phone
// shows, all open. Admins can carry on here to test.
import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { trackEvent } from '@/lib/tracking'
import { RV_POINTS, RV_DEFINITION, RV_DEMO_NOTE, RV_FREE_LINE, RV_H1, RV_PAGE_PATH } from '@/lib/realtors/video/page-copy'
import { RvDemo } from './Demo'
import { RealtorsInfo } from './Info'
import './page.css'

const SHOWN = `shutap.com${RV_PAGE_PATH}`
const PHONE_URL = `https://${SHOWN}?utm_source=desktop&utm_medium=qr`

function PhoneCode({ size }: { size: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) QRCode.toCanvas(ref.current, PHONE_URL, { width: size, margin: 1, color: { dark: '#1d1a22', light: '#ffffff' } }).catch(() => {}) }, [size])
  return <canvas ref={ref} width={size} height={size} aria-label={`Code to open ${SHOWN} on your phone`} />
}

export function RealtorsDesk({ admin, onContinue, early = false }: { admin: boolean; onContinue: () => void; /** the copy shown while the page loads: not counted as a view, and its headline is not a second h1 */ early?: boolean }) {
  useEffect(() => { if (!early) void trackEvent('rv_desk_view', { product: 'realtors', surface: 'video' }) }, [early])
  const Title = early ? 'p' : 'h1'
  return (
    <div className={early ? 'rvk rv-pre-desk' : 'rvk'} data-ph-private>
      <section className="rvk-hero">
        <div className="rvk-wrap rvk-hero-in">
          <div>
            <p className="rvk-eye">SHUTAP FOR REALTORS</p>
            <Title className="rvk-h1">{RV_H1.lead} <b>{RV_H1.rest}</b></Title>
            <p className="rvk-lead">{RV_DEFINITION}</p>
            <ul className="rvp-points">{RV_POINTS.map((x) => <li key={x}><i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>{x}</li>)}</ul>
            <div className="rvk-go">
              <PhoneCode size={124} />
              <div>
                <h2>Start shooting on your phone</h2>
                <p>Scan the code with your phone camera, or open <b>{SHOWN}</b> on your phone.</p>
                <p className="free">{RV_FREE_LINE}</p>
              </div>
            </div>
            {admin && <button type="button" className="rvk-admin" onClick={() => { void trackEvent('rv_desk_continue', { product: 'realtors', surface: 'video' }); onContinue() }}>Admin: continue on this computer</button>}
          </div>
          <div className="rvk-demo"><RvDemo size={1.05} /><p className="rvp-small">{RV_DEMO_NOTE}</p></div>
        </div>
        <nav className="rvk-wrap rvk-jump" aria-label="On this page"><a href="#why">Why it’s hard</a><a href="#how">How it works</a><a href="#authentic">Authentic</a><a href="#funny">Funny</a><a href="#pricing">Pricing</a><a href="#faq">Questions</a><a href="#about">About</a></nav>
      </section>
      <div className="rvk-wrap"><RealtorsInfo wide /></div>
    </div>
  )
}

/** A computer: a fine pointer that can hover, and a wide screen. */
export function isDesk(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches && window.innerWidth >= 900
}
