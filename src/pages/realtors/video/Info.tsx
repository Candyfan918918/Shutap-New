// Shutap for Realtors, the video product (Dec 6 2026, slice 6): everything
// under the first screen, and the body of the computer page. How it works,
// what changes, what you get, "filmed by you", the demo, what it costs, the
// questions, who is behind it. Plain text so search engines and assistants
// can read it; the words live in src/lib/realtors/video/page-copy.ts.
// The same words on a phone and a computer: a phone folds the long sections.
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { trackEvent } from '@/lib/tracking'
import { RV_ABOUT, RV_BUYERS, RV_CHART_LEADS, RV_CHART_MARKETED, RV_COST_LEAD, RV_DEFINITION, RV_DEMO_LEAD, RV_DEMO_NOTE, RV_FAQ, RV_FUNNY_CHIPS, RV_FUNNY_LEAD, RV_FUNNY_NOTE, RV_GETS, RV_GETS_LEAD, RV_HEADS, RV_HOW_LEAD, RV_LAW, RV_PAINS, RV_PAINS_LEAD, RV_PLANS, RV_POINTS, RV_REAL, RV_REAL_SHORT, RV_SOURCES, RV_SOURCES_NOTE, RV_STEPS, RV_TRUST, RV_VERSUS, type Bar } from '@/lib/realtors/video/page-copy'
import { DEMO_AT, DemoScreen, RvDemo } from './Demo'
import './page.css'
import { ctaWords } from '@/lib/ads/ctaTest'

const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'realtors', surface: 'video', ...props }) }

const Tick = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
const H2 = ({ h, id }: { h: { lead: string; rest: string }; id?: string }) => <h2 className="rvp-h2" id={id}>{h.lead} <b>{h.rest}</b></h2>
/** A small line drawing for each problem. */
const PAIN_ICONS: Record<string, ReactNode> = {
  say: <><path d="M4 5.5h16v10H10l-4 3.5v-3.5H4z" /><path d="M8 9.5h8M8 12h5" /></>,
  film: <><rect x="3.5" y="7" width="12" height="10" rx="2.5" /><path d="M15.5 10.5l5-3v9l-5-3" /></>,
  freeze: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /></>,
  same: <><rect x="4" y="4" width="11" height="11" rx="2" /><rect x="9" y="9" width="11" height="11" rx="2" /></>,
  edit: <><circle cx="7" cy="7" r="2.5" /><circle cx="7" cy="17" r="2.5" /><path d="M9 8.5l11 8M9 15.5l11-8" /></>,
  cost: <><circle cx="12" cy="12" r="8" /><path d="M14.5 9.2c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.6.8-2.6 2.1 0 3 5.4 1.4 5.4 4.3 0 1.3-1.2 2.2-2.8 2.2-1.3 0-2.4-.6-2.9-1.7M12 6v1.7M12 16.3V18" /></>,
  once: <><rect x="4" y="5.5" width="16" height="14" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /><path d="M8.5 14.5h.010" strokeWidth="2.6" /></>,
  wrong: <><path d="M12 3.5l7 2.5v5.5c0 4.3-2.9 7.4-7 9-4.1-1.6-7-4.7-7-9V6z" /><path d="M9 12l2.2 2.2L15.2 10" /></>,
}
/** Horizontal bars for a share out of 100, with the figure beside each. */
function Bars({ chart }: { chart: { title: string; bars: Bar[]; from: string } }) {
  return (
    <figure className="rvp-chart">
      <figcaption>{chart.title}</figcaption>
      <ul>{chart.bars.map((b) => <li key={b.label} className={b.us ? 'us' : undefined}><span>{b.label}</span><i><em style={{ width: `${b.n}%` }} /></i><b>{b.n}%</b></li>)}</ul>
      <small>{chart.from}</small>
    </figure>
  )
}
/** The demo screen that goes with each of the three steps. */
const STEP_SCREEN: (readonly number[])[] = [[DEMO_AT.link, DEMO_AT.sheet], [DEMO_AT.pick, DEMO_AT.script], [DEMO_AT.shot, DEMO_AT.prompter]]

/** A long section: open on a computer, folded on a phone (the heading is what is tapped). */
function Fold({ wide, h, what, children }: { wide: boolean; h: { lead: string; rest: string }; what: string; children: ReactNode }) {
  if (wide) return <section className="rvp-sec"><H2 h={h} />{children}</section>
  return (
    <details className="rvp-fold" onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) ev('rv_info_open', { what }) }}>
      <summary><h2>{h.lead} {h.rest}</h2><span aria-hidden>+</span></summary>
      {children}
    </details>
  )
}

export function RealtorsInfo({ wide = false, onStart }: { /** a computer: every section open, in rows */ wide?: boolean; /** "Make my first video" (a phone only) */ onStart?: () => void }) {
  const words = (where: string) => ctaWords('realtors', where)
  const start = (where: string) => { ev('rv_info_cta', { where, cta_words: words(where) }); ev('rv_start', { where, cta_words: words(where) }); onStart?.() }
  return (
    <div className={wide ? 'rvp wide' : 'rvp'}>
      {!wide && <p className="rvp-def">{RV_DEFINITION}</p>}
      {!wide && <ul className="rvp-points">{RV_POINTS.map((x) => <li key={x}><i><Tick /></i>{x}</li>)}</ul>}

      {/* the problems first (Candy, Dec 6 2026: address the pain points, like /smallbusiness; then: fewer words, more picture) */}
      <section className="rvp-sec" id="why">
        <H2 h={RV_HEADS.pains} />
        <p className="rvp-lead">{RV_PAINS_LEAD}</p>
        <div className="rvp-pains">
          {RV_PAINS.map((p) => (
            <div key={p.pain}>
              <span aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{PAIN_ICONS[p.icon]}</svg></span>
              <h3>{p.pain}</h3>
              <p>{p.fix}</p>
            </div>
          ))}
        </div>
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('why')}>{words('why')}</button>}
      </section>

      <section className="rvp-sec" id="how">
        <H2 h={RV_HEADS.how} />
        <p className="rvp-lead">{RV_HOW_LEAD}</p>
        <ol className="rvp-steps">
          {RV_STEPS.map((s, i) => (
            <li key={s.title}>
              {wide && <DemoScreen at={STEP_SCREEN[i]!} />}
              <div><span className="n">{i + 1}</span><div><h3>{s.title}</h3><p>{wide ? s.body : s.short}</p></div></div>
            </li>
          ))}
        </ol>
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('how')}>{words('how')}</button>}
      </section>

      <Fold wide={wide} h={RV_HEADS.gets} what="gets">
        <p className="rvp-lead">{RV_GETS_LEAD}</p>
        <div className="rvp-gets">{RV_GETS.map((g) => <article key={g.title}><h3>{g.title}</h3><p>{g.body}</p></article>)}</div>
      </Fold>

      {/* what sets Shutap apart, one: the agent films the real house */}
      <section className="rvp-sec" id="authentic">
        <H2 h={RV_HEADS.real} />
        <p className="rvp-lead">{RV_REAL_SHORT}</p>
        <div className="rvp-vs" role="table" aria-label="AI video tools compared with Shutap">
          <div className="row head" role="row"><span role="columnheader">AI video tools</span><span role="columnheader" className="us">Shutap</span></div>
          {RV_VERSUS.map((r) => <div className="row" role="row" key={r.what}><em role="rowheader">{r.what}</em><span role="cell">{r.ai}</span><span role="cell" className="us"><i><Tick /></i>{r.us}</span></div>)}
        </div>
        <p className="rvp-law"><b>{RV_LAW.tag}</b>{RV_LAW.body} <strong>{RV_LAW.so}</strong></p>
      </section>

      <section className="rvp-real">
        <div><h2>{RV_REAL.title}</h2><p>{RV_REAL.body}</p></div>
        <ul>{RV_TRUST.map((t) => <li key={t.title}><i><Tick /></i><p><b>{t.title}</b> {t.body}</p></li>)}</ul>
      </section>

      {/* what sets Shutap apart, two: funny, for social media. Every number is NAR's own. */}
      <section className="rvp-sec" id="funny">
        <H2 h={RV_HEADS.funny} />
        <p className="rvp-lead">{RV_FUNNY_LEAD}</p>
        <div className="rvp-charts">
          <div className="col">
            <Bars chart={RV_CHART_LEADS} />
            <div className="rvp-big"><b>{RV_BUYERS.n}%</b><p>{RV_BUYERS.what}<small>{RV_BUYERS.from}</small></p></div>
          </div>
          <Bars chart={RV_CHART_MARKETED} />
        </div>
        <ul className="rvp-chips">{RV_FUNNY_CHIPS.map((x) => <li key={x}><i><Tick /></i>{x}</li>)}</ul>
        <details className="rvp-src" onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open) ev('rv_info_open', { what: 'sources' }) }}>
          <summary>Where these numbers come from<span aria-hidden>+</span></summary>
          <p>{RV_FUNNY_NOTE} {RV_SOURCES.map((x, i) => <span key={x.href}>{i > 0 && '; '}<a href={x.href} target="_blank" rel="noopener noreferrer">{x.name}</a> ({x.date})</span>)}. {RV_SOURCES_NOTE}</p>
        </details>
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('funny')}>{words('funny')}</button>}
      </section>

      {wide && (
        <section className="rvp-sec rvp-see">
          <div className="rvp-see-demo"><RvDemo size={0.86} /></div>
          <div><H2 h={RV_HEADS.demo} /><p className="rvp-lead">{RV_DEMO_LEAD}</p><p className="rvp-small">{RV_DEMO_NOTE}</p></div>
        </section>
      )}

      <section className="rvp-sec" id="pricing">
        <H2 h={RV_HEADS.cost} />
        <p className="rvp-lead">{RV_COST_LEAD}</p>
        <div className="rvp-plans">
          {RV_PLANS.map((p) => <article key={p.name}><h3>{p.name}</h3><p className="price">{p.price}{p.per && <span> {p.per}</span>}</p><p>{p.body}</p></article>)}
        </div>
        <p className="rvp-small"><Link to="/pricing" onClick={() => ev('rv_info_pricing')}>All plans and what they include</Link></p>
      </section>

      <section className="rvp-sec" id="faq">
        <H2 h={RV_HEADS.faq} />
        {wide ? (
          <div className="rvp-faq-grid">{RV_FAQ.map((x) => <article key={x.q}><h3>{x.q}</h3><p>{x.a}</p></article>)}</div>
        ) : (
          <div className="rvp-faq">
            {RV_FAQ.map((x, i) => (
              <details key={x.q} open={i === 0} onToggle={(e) => { if ((e.currentTarget as HTMLDetailsElement).open && i > 0) ev('rv_info_faq', { q: x.q.slice(0, 60) }) }}>
                <summary><h3>{x.q}</h3><span aria-hidden>+</span></summary>
                <p>{x.a}</p>
              </details>
            ))}
          </div>
        )}
      </section>

      <section className="rvp-about" id="about">
        <h2>{RV_ABOUT.title}</h2>
        <p>{RV_ABOUT.helps}</p>
        <p>{RV_ABOUT.body}</p>
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('about')}>{words('about')}</button>}
      </section>
    </div>
  )
}
