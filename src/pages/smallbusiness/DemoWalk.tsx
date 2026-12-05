// The small-business demo: the product's own screens (the ones the homepage
// draws), one at a time, in the order an owner meets them. On a phone it sizes
// itself to the room the first screen leaves; a computer passes a fixed size.
import { useEffect, useRef, useState } from 'react'
import { SB_DEMO_SCREENS, SB_DEMO_STEPS, SB_DEMO_VIDEO } from '@/pages/home/sb/demoScreens'

/** The example video first, then the six screens. */
const SLIDES = [SB_DEMO_VIDEO, ...SB_DEMO_SCREENS]
import '@/pages/home/sb/sbHome.css'

/** The first screen's demo: the product's own screens, one at a time, in the
 *  order an owner meets them. Sized to whatever room the phone leaves. */
export function DemoWalk({ size }: { size?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [k, setK] = useState(size ?? 0.7)
  useEffect(() => {
    const el = box.current
    if (!el || size) return
    const fit = () => setK(Math.max(0.36, Math.min(1, (el.clientHeight - 40) / 492)))
    fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [size])
  useEffect(() => {
    // the example video holds for three seconds, then one second a screen (Candy, Dec 4)
    const t = window.setTimeout(() => setAt((i) => (i + 1) % SLIDES.length), at === 0 ? 3000 : 1000)
    box.current?.querySelectorAll<HTMLElement>('.sb-walk-one').forEach((one, i) => one.querySelectorAll('video').forEach((v) => { v.muted = true; if (i === at) void v.play().catch(() => {}); else v.pause() }))
    return () => window.clearTimeout(t)
  }, [at])
  return (
    <div className="sb-walk shp-home" ref={box} aria-label="How it works, screen by screen">
      <div className="sb-walk-stage x-sbrow" style={{ width: 236 * k, height: 492 * k }}>
        {SLIDES.map((html, i) => {
          // the showing screen sits in the middle, the one before it has slid off to the left, the rest wait on the right
          const d = (i - at + SLIDES.length) % SLIDES.length
          const x = d === 0 ? 0 : d === SLIDES.length - 1 ? -420 : 420
          return <div key={i} className="sb-walk-one" data-on={d === 0} data-off={d === SLIDES.length - 1} style={{ transform: `translateX(${x}px) scale(${k})` }} dangerouslySetInnerHTML={{ __html: html }} />
        })}
      </div>
      <div className="sb-walk-cap">{at > 0 && <b>{at}</b>}{at === 0 ? 'The video you make' : SB_DEMO_STEPS[at - 1]}<span className="dots" aria-hidden="true">{SLIDES.map((_, i) => <i key={i} data-on={i === at} />)}</span></div>
    </div>
  )
}
