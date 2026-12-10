// Shutap for small business: everything under the first screen (Nov 21
// 2026). How it works, what you get, how a business gets more views on its
// videos (the platforms' own words, sourced), about, questions. Plain
// server-rendered text so search engines and assistants can read it. The
// words live in src/lib/shops/page-copy.ts.
import { useEffect, useRef, type SyntheticEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { trackEvent } from '@/lib/tracking'
import { PLANS, usd } from '@/lib/pricing'
import { SHOP_VIDEO_CAPS } from '@/lib/entitlements'
import { SB_ABOUT, SB_FAQ, SB_GET, SB_GET_SHORT, SB_HEADS, SB_REAL_NOTE, SB_REAL_SHORT, SB_REAL_SOURCES, SB_REAL_STATS, SB_SCREENS, SB_SOURCES, SB_VERSUS, SB_VIEWS, SB_VIEWS_INTRO, SB_VIEWS_SHORT } from '@/lib/shops/page-copy'
import { SB_DEMO_SCREENS, withStills } from '@/pages/home/sb/demoScreens'
import { SB_BA_HTML as BA_HTML, SB_UP_HTML as UP_HTML } from '@/pages/home/sb/sbMoved'

/** The moved homepage clips start when scrolled to, not as the page loads. */
const quiet = (html: string) => withStills(html.replace(/ autoplay=""/g, ' preload="none"'))
const SB_UP_HTML = quiet(UP_HTML)
const SB_BA_HTML = quiet(BA_HTML)
import '@/pages/home/sb/sbHome.css'
import { Benefits } from './Benefits'
import { ctaWords } from '@/lib/ads/ctaTest'

const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'smallbusiness', ...props }) }

const Tick = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
/** How many questions show before "all questions". */
const FAQ_FIRST = 6

export function SmallBusinessInfo({ onStart }: { onStart: () => void }) {
  const words = (where: string) => ctaWords('smallbusiness', where)
  const start = (where: string) => { ev('sb_info_cta', { where, cta_words: words(where) }); ev('sb_start', { where, cta_words: words(where) }); onStart() }
  const root = useRef<HTMLDivElement>(null)
  // the screens drawn in the how-to row play their clips, muted
  // Dec 9 2026: the demo clips wait for the page to finish loading, then play
  // only while on screen, so on a phone the headline and buttons get the
  // connection first. They look the same once they play.
  useEffect(() => {
    const el = root.current
    if (!el) return
    let io: IntersectionObserver | null = null
    const start = () => {
      const vids = [...el.querySelectorAll<HTMLVideoElement>('.sbi-shot video, .sbi-x video')]
      vids.forEach((v) => { v.muted = true; v.loop = true })
      if (typeof IntersectionObserver === 'undefined') { vids.forEach((v) => void v.play().catch(() => {})); return }
      io = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target as HTMLVideoElement; if (e.isIntersecting) void v.play().catch(() => {}); else v.pause() }), { rootMargin: '200px 0px' })
      vids.forEach((v) => io!.observe(v))
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => { window.removeEventListener('load', start); io?.disconnect() }
  }, [])
  const opened = (what: string) => (e: SyntheticEvent<HTMLDetailsElement>) => { if (e.currentTarget.open) ev('sb_info_open', { what }) }
  const faq = (x: { q: string; a: string }) => (
    <details key={x.q} onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) ev('sb_info_faq', { q: x.q.slice(0, 60) }) }}>
      <summary>{x.q}<span aria-hidden>+</span></summary>
      <p>{x.a}</p>
    </details>
  )
  return (
    <div className="sbi" ref={root}>
      {/* a computer shows these two as full sections of its own, above, so CSS hides them there */}
      <div className="sbi-mob">
        <Benefits />

        <section id="how" aria-labelledby="sbi-how">
          <p className="sbi-eye">HOW TO USE IT</p>
          <h2 id="sbi-how">{SB_HEADS.how}</h2>
          <p className="sbi-hint">Six screens. Swipe to see each one.</p>
          <ol className="sbi-reel">
            {SB_SCREENS.map((x, i) => (
              <li key={x.title}>
                <div className="sbi-shot shp-home" aria-hidden="true"><div className="x-sbrow" dangerouslySetInnerHTML={{ __html: SB_DEMO_SCREENS[i] ?? '' }} /></div>
                <h3><b>{i + 1}</b>{x.title}</h3>
                <p>{x.short}</p>
              </li>
            ))}
          </ol>
          <button type="button" className="sbi-btn" onClick={() => start('how')}>{words('how')}</button>
        </section>

        <section id="real" aria-labelledby="sbi-real">
          <p className="sbi-eye">REAL, NOT AI-MADE</p>
          <h2 id="sbi-real">{SB_HEADS.real}</h2>
          <p className="sbi-lead">{SB_REAL_SHORT}</p>
          <div className="sbi-vs" role="table" aria-label="AI video tools compared with Shutap">
            <div className="row head" role="row"><span role="columnheader">AI video tools</span><span role="columnheader" className="us">Shutap</span></div>
            {SB_VERSUS.map((r) => <div className="row" role="row" key={r.what}><em role="rowheader">{r.what}</em><span role="cell">{r.ai}</span><span role="cell" className="us"><i><Tick /></i>{r.us}</span></div>)}
          </div>
          <div className="sbi-stats">
            {SB_REAL_STATS.map((x) => <div key={x.n}><b>{x.n}</b><p>{x.what}<small>{x.from}</small></p></div>)}
          </div>
          <details className="sbi-more" onToggle={opened('real_sources')}>
            <summary>Where these numbers come from<span aria-hidden>+</span></summary>
            <p>{SB_REAL_NOTE} {SB_REAL_SOURCES.map((x, i) => <span key={x.href}>{i > 0 && '; '}<a href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a> ({x.date})</span>)}. The Animoto survey covered just over 450 US consumers and marketers.</p>
          </details>
        </section>
      </div>

      <section aria-labelledby="sbi-get">
        <p className="sbi-eye">WHAT YOU GET</p>
        <h2 id="sbi-get">{SB_HEADS.get}</h2>
        <p className="sbi-lead">One vertical video: your three shots with the words on screen, ready to post. Here’s a shot from today’s skit “Saturday Energy”, with the words added on screen.</p>
        <div className="shp-home sbi-x" dangerouslySetInnerHTML={{ __html: SB_UP_HTML }} />
        <ul className="sbi-chips">{SB_GET_SHORT.map((g) => <li key={g}><i><Tick /></i>{g}</li>)}</ul>
        <details className="sbi-more" onToggle={opened('get')}>
          <summary>See the details<span aria-hidden>+</span></summary>
          <ul className="sbi-list">{SB_GET.map((g) => <li key={g}>{g}</li>)}</ul>
        </details>
      </section>

      <section id="pocket" aria-labelledby="sbi-pocket">
        <p className="sbi-eye">WITHOUT AND WITH SHUTAP</p>
        <h2 id="sbi-pocket">A creative team, in your pocket.</h2>
        <p className="sbi-lead">Big brands have writers, a film crew and an editor. Now you have Shutap.</p>
        <div className="shp-home sbi-x" dangerouslySetInnerHTML={{ __html: SB_BA_HTML }} />
        <button type="button" className="sbi-btn" onClick={() => start('pocket')}>{words('pocket')}</button>
      </section>

      <section id="views" aria-labelledby="sbi-views">
        <p className="sbi-eye">MORE VIEWS</p>
        <h2 id="sbi-views">{SB_HEADS.views}</h2>
        <p className="sbi-lead">{SB_VIEWS_SHORT}</p>
        <div className="sbi-faq sbi-pts">
          {SB_VIEWS.map((v, i) => (
            <details key={v.title} onToggle={opened('views_' + i)}>
              <summary><b>{i + 1}</b>{v.title}<span aria-hidden>+</span></summary>
              <p>{v.says}</p><p className="so">{v.so}</p>
            </details>
          ))}
        </div>
        <details className="sbi-more" onToggle={opened('views_sources')}>
          <summary>Sources<span aria-hidden>+</span></summary>
          <p>{SB_VIEWS_INTRO} {SB_SOURCES.map((x, i) => <span key={x.href}>{i > 0 && '; '}<a href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a> ({x.date})</span>)}.</p>
        </details>
      </section>

      <section id="about" aria-labelledby="sbi-about">
        <p className="sbi-eye">ABOUT IT</p>
        <h2 id="sbi-about">{SB_HEADS.about}</h2>
        <p className="sbi-lead">{SB_ABOUT[0]}</p>
        <details className="sbi-more" onToggle={opened('about')}>
          <summary>More about Shutap<span aria-hidden>+</span></summary>
          {SB_ABOUT.slice(1).map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
        </details>
      </section>

      <section aria-labelledby="sbi-price">
        <p className="sbi-eye">PRICE</p>
        <h2 id="sbi-price">Start free. Stay if it works.</h2>
        <div className="sbi-plans">
          <div><h3>Free</h3><p className="amt">$0</p><p>Your first {SHOP_VIDEO_CAPS.free} videos</p></div>
          <div><h3>Basic</h3><p className="amt">{usd(PLANS.basic.amount)}<span> / month</span></p><p>{SHOP_VIDEO_CAPS.basic} new video every day, one business</p></div>
        </div>
        <p className="sbi-src">The same Basic plan covers every Shutap product. <Link to="/pricing" onClick={() => ev('sb_info_link', { to: 'pricing' })}>See pricing</Link>.</p>
      </section>

      <section id="faq" aria-labelledby="sbi-faq">
        <p className="sbi-eye">QUESTIONS</p>
        <h2 id="sbi-faq">{SB_HEADS.faq}</h2>
        <div className="sbi-faq">{SB_FAQ.slice(0, FAQ_FIRST).map(faq)}</div>
        <details className="sbi-more sbi-allq" onToggle={opened('faq_all')}>
          <summary>All {SB_FAQ.length} questions<span aria-hidden>+</span></summary>
          <div className="sbi-faq">{SB_FAQ.slice(FAQ_FIRST).map(faq)}</div>
        </details>
        <button type="button" className="sbi-btn" onClick={() => start('faq')}>{words('faq')}</button>
        <p className="sbi-src">Humor is attention. · 18+ · Your videos stay yours. · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></p>
        <p className="sbi-src">© {new Date().getFullYear()} Shutap. All rights reserved.</p>
      </section>
    </div>
  )
}
