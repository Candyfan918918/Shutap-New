// Shutap for Realtors, the video product (Dec 6 2026, slice 6): everything
// under the first screen, and the body of the computer page. How it works,
// what changes, what you get, "filmed by you", the demo, what it costs, the
// questions, who is behind it. Plain text so search engines and assistants
// can read it; the words live in src/lib/realtors/video/page-copy.ts.
// The same words on a phone and a computer: a phone folds the long sections.
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { trackEvent } from '@/lib/tracking'
import { RV_ABOUT, RV_COST_LEAD, RV_DEFINITION, RV_DEMO_LEAD, RV_DEMO_NOTE, RV_FAQ, RV_GETS, RV_GETS_LEAD, RV_HEADS, RV_HOW_LEAD, RV_PAIRS, RV_PAIRS_LEAD, RV_PLANS, RV_REAL, RV_STEPS, RV_TRUST } from '@/lib/realtors/video/page-copy'
import { DEMO_AT, DemoScreen, RvDemo } from './Demo'
import './page.css'

const ev = (name: string, props: Record<string, unknown> = {}) => { void trackEvent(name, { product: 'realtors', surface: 'video', ...props }) }

const Tick = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
const H2 = ({ h, id }: { h: { lead: string; rest: string }; id?: string }) => <h2 className="rvp-h2" id={id}>{h.lead} <b>{h.rest}</b></h2>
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
  const start = (where: string) => { ev('rv_info_cta', { where }); onStart?.() }
  return (
    <div className={wide ? 'rvp wide' : 'rvp'}>
      {!wide && <p className="rvp-def">{RV_DEFINITION}</p>}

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
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('how')}>Make my first video</button>}
      </section>

      <Fold wide={wide} h={RV_HEADS.pairs} what="pairs">
        <p className="rvp-lead">{RV_PAIRS_LEAD}</p>
        <div className="rvp-pairs">
          {RV_PAIRS.map((p) => (
            <div key={p.without} className="rvp-pair">
              <p><span>WITHOUT SHUTAP</span>{p.without}</p>
              <p className="us"><span>WITH SHUTAP</span>{p.with}</p>
            </div>
          ))}
        </div>
      </Fold>

      <Fold wide={wide} h={RV_HEADS.gets} what="gets">
        <p className="rvp-lead">{RV_GETS_LEAD}</p>
        <div className="rvp-gets">{RV_GETS.map((g) => <article key={g.title}><h3>{g.title}</h3><p>{g.body}</p></article>)}</div>
      </Fold>

      <section className="rvp-real">
        <div><h2>{RV_REAL.title}</h2><p>{RV_REAL.body}</p></div>
        <ul>{RV_TRUST.map((t) => <li key={t.title}><i><Tick /></i><p><b>{t.title}</b> {t.body}</p></li>)}</ul>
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
        {!wide && onStart && <button type="button" className="rvp-btn" onClick={() => start('about')}>Make my first video</button>}
      </section>
    </div>
  )
}
