/* The new homepage, small business first (Nov 21 2026, design approved by
 * Candy). Order: "Humor is attention." with the three product tiles, then
 * everything about Shutap for small business (hero, the four moving phones,
 * up close, why owners use it, plans and questions), then Realtors, Toasts,
 * trust and the closing call to action.
 *
 * Shown only while the smallbusiness flag is on, or to an admin (see the
 * index route): every small-business button goes to /smallbusiness, which is
 * dark until launch. The markup and styles come from the approved design;
 * every link is a plain href, and every tap is tracked here (admin events and
 * PostHog) with what was tapped and where it goes.
 *
 * Dec 6 2026 (Candy): small business is one section now. The headline "The
 * creative team your small business doesn't have." and the filming phone sit
 * on top of the six demo screens, which are small and in one row, as the
 * Realtors section has. "Your business, funnier." and its paragraph are gone. */
import { Suspense, lazy, memo, useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from '@tanstack/react-router'
import { trackEvent } from '@/lib/tracking'
import { Footer } from '@/components/feed/Footer'
import { SB_HOME_HTML } from './sbHomeMarkup'
import { HOME_REALTORS_HTML } from './homeRealtors'
import { forwardToBits } from '../ProductHome'
import '@/components/feed/feed.css'
import './sbHome.css'

/** The homepage markup with the Realtors section in its place. One object, made once: React puts the markup
 *  in again whenever it is handed a new one, and that throws away the boxes the demo phones sit in. */
const HOME_PROP = { __html: SB_HOME_HTML.replace('<!--REALTORS-->', HOME_REALTORS_HTML) }
/** The page's own markup. Drawn once and never again (nothing in it depends on what the page knows later), so
 *  the demo phones placed inside it stay where they are.
 *  Dec 6 2026: on the published site the six Realtors phones were empty boxes. The markup had been put in a
 *  second time after the phones were given their boxes, so they were drawn into boxes no longer on the page. */
const HomeMarkup = memo(function HomeMarkup({ box }: { box: RefObject<HTMLDivElement | null> }) {
  return <div ref={box} className="shp-home" dangerouslySetInnerHTML={HOME_PROP} />
})
/** The Realtors demo (the product's own screens) is loaded after the page, so the homepage itself stays light. */
const DemoScreen = lazy(() => import('@/pages/realtors/video/Demo').then((m) => ({ default: m.DemoScreen })))
/** One list per phone, made once, so a phone is not started again on every draw. */
const ONE: Record<number, readonly number[]> = {}
const only = (i: number) => (ONE[i] ??= [i])

/** What a tap was, from the nearest section and the link's own words. */
function describe(a: HTMLAnchorElement): Record<string, unknown> {
  const section = a.closest('section, article')
  const where = section?.id || section?.getAttribute('aria-labelledby') || section?.className.split(' ').find((c) => c && c !== 'rv') || 'page'
  return { cta: a.dataset.cta || (a.textContent || '').trim().slice(0, 60), href: a.getAttribute('href'), where }
}

export function SmallBusinessHome() {
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  // where the Realtors demo's phones go: the boxes in the section's markup, each naming its screen
  const [phones, setPhones] = useState<{ box: HTMLElement; at: number }[]>([])

  useEffect(() => {
    // old links that expected the homepage write box still go to /bits
    if (window.location.hash === '#mirror') { window.location.replace('/mirror'); return }
    if (forwardToBits()) return
    void trackEvent('home_view', { surface: 'home', version: 'smallbusiness' })
    const root = ref.current
    if (!root) return
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest('a') as HTMLAnchorElement | null
      if (!a || !root.contains(a)) return
      const href = a.getAttribute('href') || ''
      void trackEvent('home_cta', { surface: 'home', version: 'smallbusiness', ...describe(a) })
      // same-site links move inside the app, without a full reload
      if (href.startsWith('/') && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
        e.preventDefault()
        void navigate({ to: href as '/' })
      }
    }
    root.addEventListener('click', onClick)
    // the finished-video demos are muted loops; some browsers need a nudge
    root.querySelectorAll('video').forEach((v) => { v.muted = true; void v.play?.().catch(() => {}) })
    return () => root.removeEventListener('click', onClick)
  }, [navigate])

  // The demo phones go into the boxes the Realtors section has for them. The boxes are looked for again
  // whenever the markup under the page changes, so a phone is never left drawing into a box that is gone.
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const find = () => setPhones((old) => {
      const now = [...root.querySelectorAll<HTMLElement>('[data-rv-screen]')].map((box) => ({ box, at: Number(box.dataset.rvScreen) })).filter((x) => Number.isInteger(x.at))
      if (old.length === now.length && old.every((o, i) => o.box === now[i]!.box)) return old
      // a box new to the page starts empty: anything already in it is not a phone React is drawing
      for (const x of now) if (!old.some((o) => o.box === x.box)) x.box.replaceChildren()
      return now
    })
    find()
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(find) : null
    mo?.observe(root, { childList: true })
    return () => mo?.disconnect()
  }, [])

  return (
    <div>
      <HomeMarkup box={ref} />
      {phones.map((x) => createPortal(<Suspense fallback={null}><DemoScreen at={only(x.at)} scale={0.7} /></Suspense>, x.box, String(x.at)))}
      <div className="fd" style={{ minHeight: 0 }}>
        <Footer />
      </div>
    </div>
  )
}
