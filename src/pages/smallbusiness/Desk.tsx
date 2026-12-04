// Shutap for small business on a computer (Nov 21 2026, build brief Part 1):
// nothing is made or filmed on a computer, so a desktop visitor gets one
// screen that sends them to their phone: a code to scan, or the address to
// type. Admins can carry on here to test.
import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { trackEvent } from '@/lib/tracking'
import { DemoWalk } from './DemoWalk'

const PHONE_URL = 'https://shutap.com/smallbusiness?utm_source=desktop&utm_medium=qr'

export function DeskGate({ admin, onContinue, name = '', city = '' }: { admin: boolean; onContinue: () => void; name?: string; city?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // carry the business name and city typed on a guide page over to the phone
    let url = PHONE_URL
    if (name) url += `&name=${encodeURIComponent(name)}`
    if (city) url += `&city=${encodeURIComponent(city)}`
    if (ref.current) QRCode.toCanvas(ref.current, url, { width: 132, margin: 1, color: { dark: '#1d1a22', light: '#ffffff' } }).catch(() => {})
  }, [name, city])
  useEffect(() => { void trackEvent('sb_desk_view', { product: 'smallbusiness' }) }, [])
  return (
    <div className="sb sb-desk" data-ph-private>
      <div className="sb-desk-in">
        <div className="sb-desk-txt">
          <p className="sb-eyebrow">SHUTAP FOR SMALL BUSINESS</p>
          <h1 className="sb-h1">The <b>creative team</b> your small business doesn’t have.</h1>
          <p className="sb-sub">Say one thing that happened at work today. Shutap drafts three funny skits about your own business, you pick one and change any line, and your phone becomes the set: it shows you what to say and film for each shot, then joins your three clips into one video with the words on screen.</p>
          <p className="sb-desk-real">Your story, your face, your phone. <b>No AI actors:</b> you or your team film it.</p>
          <div className="sb-desk-go">
            <canvas ref={ref} width={132} height={132} aria-label="Code to open shutap.com/smallbusiness on your phone" />
            <div>
              <h2>Start on your phone</h2>
              <p>You film with your phone’s camera, so it runs there. Point your phone’s camera at the code, or type <b>shutap.com/smallbusiness</b>.</p>
              <p className="free">First 3 videos free · no card</p>
            </div>
          </div>
          <p className="sb-desk-more"><a href="#how">How it works</a><a href="#real">Why film it yourself</a><a href="#faq">Questions</a><a href="#about">About</a></p>
          {admin && <button type="button" className="sb-quiet" style={{ justifyContent: 'flex-start', padding: 0 }} onClick={() => { void trackEvent('sb_desk_continue', { product: 'smallbusiness' }); onContinue() }}>Admin: continue on this computer</button>}
        </div>
        <div className="sb-desk-demo">
          <DemoWalk size={1.12} />
        </div>
      </div>
    </div>
  )
}

/** A computer: a fine pointer that can hover, and a wide screen. */
export function isDesk(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches && window.innerWidth >= 900
}
