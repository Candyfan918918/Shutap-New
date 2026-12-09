import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { KitPage } from '@/pages/realtors/KitPage'
import { RealtorOutputs } from '@/pages/realtors/RealtorOutputs'
import { pageMeta } from '@/lib/seo/page-meta'
import { KIT_ONCE, PLANS, usd } from '@/lib/pricing'
import { Footer } from '@/components/feed/Footer'
import { trackEvent } from '@/lib/tracking'
import { getFlags } from '@/lib/flags.functions'
import { breadcrumbScript } from '@/lib/seo/breadcrumbs'
import { SITE_URL } from '@/lib/site'
import { RV_DESCRIPTION, RV_KEYWORDS, RV_PAGE_PATH, RV_TITLE, rvStructuredData } from '@/lib/realtors/video/page-copy'
import { RealtorsVideoPage } from '@/pages/realtors/video/Page'
import '@/components/feed/feed.css'
import '@/pages/realtors/realtors.css'

// Shutap for Realtors. Dec 6 2026 (Candy: "just go live on /realtors now I
// will test live"): /realtors is the video product (paste the listing link →
// check the facts → a script from them → film it shot by shot on the phone),
// server-rendered with its search title, description and questions marked up.
//
// The kit page that lived here is still in the build and still opens:
//   /realtors?kit=<id>        a kit already made (My creations links here)
//   /realtors?kit=…&session_id=…  /  ?prepaid=…   coming back from a kit checkout
//   /realtors?view=kit        the kit page itself (make one, buy one)
// Nothing was deleted and the $12.99 checkout was not retired: both wait on
// Candy. SHUTAP_FLAG_REALTORSVIDEO=0 puts the kit page back on /realtors.
const KIT_TITLE = 'Shutap for Realtors — turn every listing into a video script and content campaign'
const KIT_DESC = 'Paste the listing link. Get a real estate video script for the walkthrough, a voiceover, a teleprompter and every listing post from just listed to sold. Fair-housing checked. First kit free.'

export const Route = createFileRoute('/realtors/')({
  // every field forgives a value it cannot read (a hand-typed ?text=1 arrives as a number), so the page never fails on its address
  validateSearch: (s: Record<string, unknown>) => z.object({
    kit: z.string().uuid().optional().catch(undefined),
    session_id: z.string().max(200).optional().catch(undefined),
    prepaid: z.string().max(200).optional().catch(undefined),
    view: z.string().max(10).optional().catch(undefined),
    url: z.string().max(2000).optional().catch(undefined),
    text: z.union([z.string().max(2), z.number()]).transform(String).optional().catch(undefined),
  }).parse(s),
  loaderDeps: ({ search }) => ({ kitPage: !!(search.kit || search.session_id || search.prepaid || search.view === 'kit') }),
  loader: async ({ deps }) => {
    const flags = await getFlags().catch(() => null)
    // if the flags cannot be read, the kit page (what /realtors was) shows
    return { video: !!flags?.realtorsvideo && !deps.kitPage, kitPage: deps.kitPage }
  },
  head: ({ loaderData }) => {
    if (loaderData?.video) {
      return {
        meta: [...pageMeta(RV_TITLE, RV_DESCRIPTION, RV_PAGE_PATH), { name: 'keywords', content: RV_KEYWORDS.join(', ') }],
        links: [{ rel: 'canonical', href: `${SITE_URL}${RV_PAGE_PATH}` }],
        scripts: [
          ...rvStructuredData(SITE_URL, RV_PAGE_PATH).map((d) => ({ type: 'application/ld+json', children: JSON.stringify(d) })),
          breadcrumbScript([{ name: 'Realtors', path: RV_PAGE_PATH }]),
        ],
      }
    }
    // a kit, a checkout return or the kit page: never a search result of its own
    if (loaderData?.kitPage) return { meta: [...pageMeta(KIT_TITLE, KIT_DESC, '/realtors'), { name: 'robots', content: 'noindex' }] }
    return { meta: pageMeta(KIT_TITLE, KIT_DESC, '/realtors') }
  },
  component: RealtorsHome,
})

function RealtorsHome() {
  const { video } = Route.useLoaderData()
  if (!video) return <Landing />
  // Session replay shows this page's own copy; the flow masks its own steps
  // (facts, script, films) and every input is masked in posthog.ts.
  return <RealtorsVideoPage path={RV_PAGE_PATH} />
}

/** what one kit covers, scrolling right to left under the header */
const BANNER = ['Shoot mode', 'Delivery cues', 'Just listed', 'Open-house invite', '3-frame story', 'Sign line', 'Day-before reminder', 'Thank-you text', 'Price improvement', 'Pending', 'Sold', 'Instagram', 'TikTok', 'Facebook', 'LinkedIn', 'MLS description', 'Shoot mode']

function Banner() {
  const run = BANNER.flatMap((b) => [<span key={b}>{b}</span>, <i key={b + '·'} aria-hidden>●</i>])
  return (
    <div className="rl-marq" aria-label={`Everything one kit covers: ${BANNER.join(', ')}`}>
      <div className="rl-marq-run" aria-hidden>{run}{BANNER.flatMap((b) => [<span key={b + '2'}>{b}</span>, <i key={b + '·2'}>●</i>])}</div>
    </div>
  )
}

/** the second paste box, mid-page: it hands the link to the top box, which
 *  reads it (one flow: same sign-in, same draft kept) */
function MidPaste() {
  const [u, setU] = useState('')
  const [err, setErr] = useState('')
  const go = () => {
    const v = u.trim()
    if (!/^https?:\/\//i.test(v)) { setErr(v ? "that doesn't look like a web address · it starts with https://" : 'paste your listing link first · it starts with https://'); void trackEvent('paste_box_submit', { product: 'realtors', box: 'mid', how: 'url', invalid: true }); return }
    setErr('')
    window.dispatchEvent(new CustomEvent('rl-paste', { detail: v }))
  }
  return (
    <form className="rl-mid" onSubmit={(e) => { e.preventDefault(); go() }} data-ph-private>
      <label htmlFor="rl-url-2">Try it on yours.</label>
      <div className="row">
        <input id="rl-url-2" className="rl-input" placeholder="https://… your listing link" value={u} onChange={(e) => { setU(e.target.value); if (err) setErr('') }} inputMode="url" autoComplete="off" />
        <button type="submit" className="rl-btn">Get my free kit →</button>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </form>
  )
}

function Landing() {
  const { kit, session_id, prepaid, url, text } = Route.useSearch()
  return (
    <div className="fd rl">
      {!kit && <Banner />}
      <KitPage kitId={kit} sessionId={session_id} prepaidSession={prepaid} urlIn={url} textIn={text === '1'} aside={<RealtorOutputs />}>
        <div className="rl-lower">
          <div className="rl-steps3">
            <div><p className="n">1</p><h3>Paste</h3><p>Check the facts Shutap read back.</p></div>
            <div><p className="n">2</p><h3>Pick a tone</h3><p>Professional, funny, luxury or young.</p></div>
            <div><p className="n">3</p><h3>Copy, rehearse, shoot, post</h3><p>Copy from your phone, or rehearse and film in shoot mode, with a cue on how to say each line.</p></div>
          </div>

          <MidPaste />

          <div>
            <p className="rl-kicker" style={{ textAlign: 'left', margin: '0 0 10px' }}>Pricing</p>
            <div className="rl-price4">
              <div className="on"><h3>First kit · free</h3><p>Marked “— shutap.com”.</p></div>
              <div><h3>One kit · {usd(KIT_ONCE.amount)}</h3><p>No subscription, no marks.</p></div>
              <div><h3>Basic · {usd(PLANS.basic.amount)}/mo</h3><p>20 kits a month.</p></div>
              <div><h3>Pro · {usd(PLANS.pro.amount)}/mo</h3><p>Unlimited.</p></div>
            </div>
            <p className="rl-note" style={{ marginTop: 8 }}>Copies, the PDF and shoot mode are unlimited on every kit. <Link to="/pricing" className="rl-note" style={{ textDecoration: 'underline' }}>All plans</Link></p>
          </div>

          <div className="rl-who">
            <div style={{ flex: '1 1 480px', minWidth: 0 }}>
              <h2>Who’s behind this</h2>
              <p>Built in Menlo Park, CA by founder Candy Fan. Questions: <a href="mailto:hello@shutap.com">hello@shutap.com</a></p>
            </div>
            <button type="button" className="rl-btn rl-btn-lg" onClick={() => { void trackEvent('seo_cta_clicked', { page: 'realtors', product: 'realtors', kind: 'who_block' }); const el = document.getElementById('rl-url') ?? document.getElementById('rl-text'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); window.setTimeout(() => (el as HTMLElement | null)?.focus(), 400) }}>Get my free kit ↑</button>
          </div>
        </div>
      </KitPage>
      <Footer />
    </div>
  )
}
