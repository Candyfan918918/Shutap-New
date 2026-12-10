// Shutap for Realtors, the video product (Dec 6 2026, slice 6): the first
// screen a phone shows. The headline, the demo of the product's own screens,
// the button. Rendered by the page before the flow mounts and by the flow
// after, so nothing changes when the flow takes over.
import { RV_DEMO_NOTE, RV_FREE_LINE, RV_H1 } from '@/lib/realtors/video/page-copy'
import { RvDemo } from './Demo'

/** The first screen a phone shows: the headline, the demo, the button. */
export function Welcome({ onStart, href, label = 'Make my first video' }: { onStart?: () => void; /** before the flow mounts the button is a plain link */ href?: string; /** the start button's words (wording test) */ label?: string }) {
  return (
    <div className="sb-screen sb-w rv-w">
      <p className="rv-eye">SHUTAP FOR REALTORS</p>
      <h1 className="sb-h1">{RV_H1.lead} <b>{RV_H1.rest}</b></h1>
      <RvDemo />
      {href ? <a className="sb-btn" style={{ alignSelf: 'stretch' }} href={href}>{label}</a> : <button type="button" className="sb-btn" style={{ alignSelf: 'stretch' }} onClick={onStart}>{label}</button>}
      <p className="sb-note" style={{ marginTop: 10 }}>{RV_FREE_LINE} · <a href="#how" className="sb-link">how it works</a></p>
      <p className="rv-demo-note">{RV_DEMO_NOTE}</p>
    </div>
  )
}
