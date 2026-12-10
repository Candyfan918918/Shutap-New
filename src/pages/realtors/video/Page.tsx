// The realtor video page (Dec 6 2026, slice 6): the phone flow on top, the
// information under its first screen; a computer gets the page that explains
// it and a code to scan. The flow needs the browser (camera, storage), so it
// mounts after the page loads; until then, and for search engines once the
// page is open, the same first screen and the same sections are rendered. A
// computer and a phone get different first screens, and both are in the page
// from the start: CSS shows the one that fits, so neither flashes the other.
import { useEffect, useState } from 'react'
import { RealtorsDesk } from './Desk'
import { RealtorsVideoFlow } from './Flow'
import { RealtorsInfo } from './Info'
import { Welcome } from './Welcome'
import '@/pages/smallbusiness/smallbusiness.css'
import './video.css'
import './page.css'

export function RealtorsVideoPage({ path }: { /** where this page is served: /realtors */ path: string }) {
  const [mounted, setMounted] = useState(false)
  // the information shows under the first screen only, never under a step of the flow
  const [at, setAt] = useState<string>('welcome')
  const [startRequest, setStartRequest] = useState(0)
  useEffect(() => { setMounted(true) }, [])
  const toTop = () => { try { window.scrollTo({ top: 0, behavior: 'smooth' }) } catch { /* noop */ } }
  return (
    <>
      {mounted ? <RealtorsVideoFlow onStep={setAt} startRequest={startRequest} /> : (
        <>
          <RealtorsDesk early admin={false} onContinue={() => {}} />
          <div className="sb rv rv-pre-phone"><div className="sb-phone"><div className="sb-top" /><Welcome href={path} /></div></div>
        </>
      )}
      {at === 'welcome' && <div className="rv-info-phone"><RealtorsInfo onStart={() => setStartRequest((n) => n + 1)} /></div>}
    </>
  )
}
