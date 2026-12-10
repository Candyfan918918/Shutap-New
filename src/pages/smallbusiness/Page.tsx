// The /smallbusiness page: the phone flow on top, the information under it.
// The flow needs the browser (camera, storage), so it mounts after the page
// loads; until then, and for search engines, the same first screen is
// rendered (headline, demo and button), so an owner on a slow phone never
// sees one screen turn into another. A computer and a phone get different
// first screens, and both are in the page from the start: CSS shows the one
// that fits (the same test the flow uses), so a computer never flashes the
// phone screen before its own.
import { useEffect, useState } from 'react'
import { SmallBusinessFlow } from './Flow'
import { SmallBusinessInfo } from './Info'
import { DemoWalk } from './DemoWalk'
import { DeskGate } from './Desk'
import './smallbusiness.css'

export function SmallBusinessPage() {
  const [mounted, setMounted] = useState(false)
  // the information shows under the first screen (and under the computer's
  // send-to-your-phone screen), never under a step of the flow
  const [at, setAt] = useState<string>('welcome')
  const [startRequest, setStartRequest] = useState(0)
  useEffect(() => { setMounted(true) }, [])
  const toTop = () => { try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch { /* noop */ } }
  return (
    <>
      {mounted ? <SmallBusinessFlow onStep={setAt} startRequest={startRequest} /> : (
        <>
        <DeskGate early admin={false} onContinue={() => {}} />
        <div className="sb sb-pre-phone">
          <div className="sb-phone">
            <div className="sb-top" />
            {/* the same first screen the flow shows, so nothing changes when it takes over */}
            <div className="sb-screen sb-w">
              <h1 className="sb-h1">The <b>creative team</b> your small business doesn’t have.</h1>
              <p className="sb-real">Your story, your face, your phone. <b>No AI actors:</b> you or your team film it.</p>
              <DemoWalk />
              <a className="sb-btn" style={{ alignSelf: 'stretch' }} href="/smallbusiness">Make my first video</a>
              <p className="sb-note" style={{ marginTop: 12 }}>First 3 videos free · no card · <a href="#how" className="sb-link">how it works</a></p>
            </div>
          </div>
        </div>
        </>
      )}
      {(at === 'welcome' || at === 'desk') && <SmallBusinessInfo onStart={at === 'welcome' ? () => setStartRequest((n) => n + 1) : toTop} />}
    </>
  )
}
