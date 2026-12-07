import { useSmallBusinessOpen } from '@/hooks/use-smallbusiness-open'
import { SHOP_VIDEO_CAPS } from '@/lib/entitlements'
import { KEEP_DAYS } from '@/lib/shops/shop'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ogImageMeta } from '@/lib/seo/meta'
import { SITE_URL } from '@/lib/site'
import { breadcrumbScript } from '@/lib/seo/breadcrumbs'
import { ONE_TIME_LINE, PLANS, PLAN_SUMMARY, TOAST_ONCE, usd } from '@/lib/pricing'
import { BIT_CAPS } from '@/lib/bits/plans'
import { TOAST_CAPS } from '@/lib/entitlements'
import { Check, Video, MessageSquareText, ScrollText, Download, FolderHeart, BadgeCheck, ShieldCheck, CreditCard, Lock } from 'lucide-react'
import { Footer } from '@/components/feed/Footer'
import '@/components/feed/feed.css'

const PATH = '/pricing'
const BASIC = PLANS.basic.amount

const TITLE = `Pricing — Shutap plans from ${usd(BASIC)}/mo`
const DESCRIPTION = `Free: your first ${SHOP_VIDEO_CAPS.free} videos, 3 bits and your first toast. Basic ${usd(BASIC)}/month: ${SHOP_VIDEO_CAPS.basic} new video every day, 3 bits a day with rewrites, 1 toast a month, no watermark. Downloads and copies always unlimited.`

const QA = [
  { q: 'Is Shutap free?', a: `Yes. A free account gets your first ${SHOP_VIDEO_CAPS.free} videos, 3 bits and your first toast. Bits and toasts are marked "— shutap.com" on Free; videos carry no Shutap mark.` },
  { q: 'What does Basic include for videos?', a: `${SHOP_VIDEO_CAPS.basic} new video every day, for ${usd(BASIC)} a month. An unused day does not carry over. Each video is kept ${KEEP_DAYS} days to download again.` },
  { q: 'What do I pay for?', a: 'Only for making something new. Downloads, copies, the prompter and "funnier" are always unlimited, and everything you made stays in My creations.' },
  { q: 'Can I buy just one toast?', a: `Yes: ${usd(TOAST_ONCE.amount)} for one toast, no subscription.` },
  { q: 'Can I cancel anytime?', a: 'Yes. You keep your plan until the end of the period you paid for. Payments are handled by Stripe.' },
]

export const Route = createFileRoute('/pricing')({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: `${SITE_URL}${PATH}` },
      ...ogImageMeta(),
      { name: 'twitter:title', content: TITLE },
      { name: 'twitter:description', content: DESCRIPTION },
    ],
    links: [{ rel: 'canonical', href: `${SITE_URL}${PATH}` }],
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: 'Shutap',
          description: 'Funny videos you film on your phone, bits and toasts.',
          brand: { '@type': 'Brand', name: 'Shutap' },
          url: SITE_URL,
          offers: [
            { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', url: `${SITE_URL}/` },
            { '@type': 'Offer', name: 'Basic', price: BASIC.toFixed(2), priceCurrency: 'USD', url: `${SITE_URL}/subscribe?plan=basic` },
          ],
        }),
      },
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: QA.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
        }),
      },
      breadcrumbScript([{ name: 'Pricing', path: PATH }]),
    ],
  }),
  component: PricingPage,
})

/** Pricing (Dec 6 2026, Candy: "this looks so dry I won't pay"). Leads with
 *  what Basic makes (the real demo clips from the homepage, a small-business
 *  owner and a realtor filming themselves), then the two plans with Basic
 *  first in weight, then what every paid day gets, then the trust line.
 *  Every claim here is a shipped behaviour: one video a day shared across
 *  small business and realtor, the teleprompter while filming, no Shutap
 *  mark, My creations, unlimited downloads. No invented numbers. */
const PER_DAY = Math.round((BASIC / 30) * 100) // cents, a 30-day month

const CSS = `
.pr-hero{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}
.pr-eyebrow{display:inline-flex;gap:6px;align-items:center;font:700 12.5px var(--sora);color:var(--rose-ink);background:#fff;border:1px solid rgba(184,69,107,.25);border-radius:999px;padding:5px 12px}
.pr-h1{font:800 clamp(34px,5.2vw,60px)/1.02 var(--sora);letter-spacing:-.045em;margin:14px 0 14px;color:var(--ink-strong)}
.pr-h1 em{font-style:normal;background:linear-gradient(90deg,#b8456b,#e7548a);-webkit-background-clip:text;background-clip:text;color:transparent}
.pr-lead{font-size:18px;line-height:1.5;color:var(--text-lead);max-width:540px;margin:0}
.pr-ctas{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.pr-ctas .fd-btn{height:50px;padding:0 26px;font-size:15.5px}
.pr-cta-main{background:linear-gradient(135deg,#c24d76,#e7548a)!important;box-shadow:0 14px 30px -14px rgba(184,69,107,.8)}
.pr-small{font-size:13.5px;color:var(--text-meta);margin-top:12px;display:flex;gap:14px;flex-wrap:wrap}
.pr-small span{display:inline-flex;gap:5px;align-items:center}
.pr-phones{position:relative;display:flex;justify-content:center;gap:18px}
.pr-phone{position:relative;width:min(42%,220px);aspect-ratio:9/19;border-radius:30px;padding:7px;background:#17131a;box-shadow:0 30px 60px -30px rgba(80,20,45,.55)}
.pr-phone:nth-child(2){transform:translateY(34px)}
.pr-phone video{width:100%;height:100%;object-fit:cover;border-radius:24px;display:block}
.pr-tag{position:absolute;left:14px;bottom:16px;font:700 12px var(--sora);background:rgba(255,255,255,.92);color:var(--ink);border-radius:999px;padding:5px 10px}
.pr-cards{display:grid;grid-template-columns:1.35fr 1fr;gap:18px;max-width:980px;width:100%;margin:0 auto}
.pr-card{background:#fff;border:1px solid rgba(23,19,26,.12);border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:16px}
.pr-card.basic{border:2px solid transparent;background:linear-gradient(#fff,#fff) padding-box,linear-gradient(135deg,#b8456b,#f3a5c1) border-box;box-shadow:0 30px 60px -36px rgba(184,69,107,.7)}
.pr-ribbon{align-self:flex-start;font:700 12px var(--sora);color:#fff;background:linear-gradient(135deg,#c24d76,#e7548a);border-radius:999px;padding:5px 12px}
.pr-price{display:flex;align-items:baseline;gap:6px}
.pr-price b{font:800 52px var(--sora);letter-spacing:-.05em}
.pr-day{font-size:14px;color:var(--rose-ink);font-weight:700}
.pr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:11px;font-size:15.5px}
.pr-list li{display:flex;gap:10px;align-items:flex-start;line-height:1.35}
.pr-ck{flex:none;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:#fbe3ec;color:var(--rose-ink);margin-top:1px}
.pr-list li.lead{font-weight:700}
.pr-card .fd-btn{height:48px;font-size:15px;margin-top:auto}
.pr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;max-width:980px;width:100%;margin:0 auto}
.pr-ben{background:#fff;border:1px solid rgba(23,19,26,.1);border-radius:18px;padding:20px;display:flex;flex-direction:column;gap:8px}
.pr-ben .ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#fbe3ec,#fff);color:var(--rose-ink);border:1px solid rgba(184,69,107,.2)}
.pr-ben h3{margin:4px 0 0;font:700 16px var(--sora)}
.pr-ben p{margin:0;font-size:14.5px;line-height:1.45;color:var(--text-muted)}
.pr-h2{font:800 clamp(24px,3vw,34px) var(--sora);letter-spacing:-.035em;text-align:center;margin:0}
.pr-trust{display:flex;justify-content:center;gap:22px;flex-wrap:wrap;font-size:14px;color:var(--text-muted)}
.pr-trust span{display:inline-flex;gap:6px;align-items:center}
@media (max-width:860px){
 .pr-hero{grid-template-columns:1fr;gap:28px}
 .pr-phones{order:-1}
 .pr-phone{width:40%}
 .pr-cards,.pr-grid{grid-template-columns:1fr}
}
`

const BENEFITS = [
  { Icon: Video, h: 'A new video every day', p: 'Film yourself or your team. The people on camera are real, never AI.' },
  { Icon: MessageSquareText, h: 'Scripted from your real day', p: 'Tell Shutap what happened. It writes a funny script in your voice, and you keep or change every line.' },
  { Icon: ScrollText, h: 'A teleprompter while you film', p: 'Your lines on screen with what to do in each shot, so you never stand there wondering what to say.' },
  { Icon: BadgeCheck, h: 'No watermark', p: 'Nothing you make on Basic carries a Shutap mark. It looks like yours, because it is.' },
  { Icon: FolderHeart, h: 'Your portfolio', p: `Everything you make lives in My creations. Videos are kept ${KEEP_DAYS} days to download again.` },
  { Icon: Download, h: 'Unlimited downloads', p: 'Download, copy and re-download as often as you like. You only pay to make something new.' },
]

const BASIC_LIST = [
  `${SHOP_VIDEO_CAPS.basic} new video every day`,
  `${BIT_CAPS.basic} bits a day, with rewrites`,
  `${TOAST_CAPS.basic} toast a month`,
  'No watermark on anything',
  'Your portfolio in My creations',
  'Unlimited downloads, copies and teleprompter',
]

function Ck() { return <span className="pr-ck"><Check size={13} strokeWidth={3} /></span> }

function PricingPage() {
  const sbOpen = useSmallBusinessOpen()
  return (
    <div className="fd">
      <style>{CSS}</style>
      <div className="fd-col" style={{ maxWidth: 'var(--page-max)', boxSizing: 'border-box', padding: '44px var(--page-pad) 64px', gap: 56 }}>

        <section className="pr-hero">
          <div>
            <span className="pr-eyebrow">Basic · {usd(BASIC)} a month</span>
            <h1 className="pr-h1">A funny video, <em>every single day.</em></h1>
            <p className="pr-lead">You and your team on camera. Shutap writes the script from what really happened and guides every shot. About {PER_DAY}¢ a day.</p>
            <div className="pr-ctas">
              <a href="/subscribe?plan=basic" className="fd-btn pr-cta-main">get Basic</a>
              <Link to="/" className="fd-btn ghost">start free</Link>
            </div>
            <div className="pr-small">
              <span><CreditCard size={15} /> Free needs no card</span>
              <span><ShieldCheck size={15} /> Cancel anytime</span>
              <span><Lock size={15} /> Payments by Stripe</span>
            </div>
          </div>
          <div className="pr-phones" aria-hidden>
            <div className="pr-phone">
              <video src="/home/sb/barista-smile.mp4" poster="/home/products/sb-smile-poster.jpg" autoPlay muted loop playsInline />
            </div>
            <div className="pr-phone">
              <video src="/home/realtors/tour-agent-talking.mp4" poster="/home/realtors/tour-agent-talking.jpg" autoPlay muted loop playsInline />
            </div>
          </div>
        </section>

        <section className="pr-cards">
          <div className="pr-card basic">
            <div className="fd-between"><h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Basic</h2><span className="pr-ribbon">for posting every day</span></div>
            <div>
              <div className="pr-price"><b>{usd(BASIC)}</b><span className="fd-muted">/month</span></div>
              <div className="pr-day">about {PER_DAY}¢ a day</div>
            </div>
            <ul className="pr-list">
              {BASIC_LIST.map((l, i) => <li key={l} className={i === 0 ? 'lead' : ''}><Ck />{l}</li>)}
            </ul>
            <a href="/subscribe?plan=basic" className="fd-btn block pr-cta-main">get Basic</a>
          </div>
          <div className="pr-card">
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Free</h2>
            <div className="pr-price"><b>$0</b></div>
            <ul className="pr-list">
              {PLAN_SUMMARY.free.map((l) => <li key={l}><Ck />{l}</li>)}
            </ul>
            <Link to="/" className="fd-btn ghost block">start free</Link>
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <h2 className="pr-h2">What you get every day on Basic</h2>
          <div className="pr-grid">
            {BENEFITS.map(({ Icon, h, p }) => (
              <div key={h} className="pr-ben"><span className="ic"><Icon size={19} /></span><h3>{h}</h3><p>{p}</p></div>
            ))}
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 980, width: '100%', margin: '0 auto' }}>
          {sbOpen && (
            <div className="fd-post" style={{ padding: '16px 20px', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontSize: 15.5 }}><b>Try it first:</b> <span className="fd-muted">your first {SHOP_VIDEO_CAPS.free} videos are free, no card.</span></span>
              <Link to="/smallbusiness" className="fd-btn ghost">make a video</Link>
            </div>
          )}
          <div className="fd-post" style={{ padding: '16px 20px', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: 15.5 }}><b>Just need one?</b> <span className="fd-muted">{ONE_TIME_LINE}</span></span>
            <Link to="/toasts" className="fd-btn ghost">buy one toast · {usd(TOAST_ONCE.amount)}</Link>
          </div>
          <p className="fd-muted" style={{ textAlign: 'center', margin: '6px 0 0' }}>
            For a team or company: <Link to="/business" className="fd-link">Shutap Enterprise, request pricing</Link>
          </p>
        </section>

        <div className="pr-trust">
          <span><ShieldCheck size={16} /> Cancel anytime, keep your plan to the end of the month</span>
          <span><Lock size={16} /> Your stories stay yours, never used to train models</span>
          <span><CreditCard size={16} /> Prices in USD, tax may apply</span>
        </div>

        <section style={{ maxWidth: 980, width: '100%', margin: '0 auto' }}>
          <h2 className="fd-h1" style={{ fontSize: 22, marginBottom: 10 }}>Pricing questions</h2>
          {QA.map((x) => (
            <details key={x.q} style={{ borderTop: '1px solid var(--line)', padding: '14px 0' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 15, listStyle: 'none', display: 'flex', justifyContent: 'space-between' }}>
                {x.q}
                <span aria-hidden style={{ color: 'var(--faint)' }}>+</span>
              </summary>
              <p style={{ margin: '8px 0 0', fontSize: 15, lineHeight: 1.5, color: 'var(--ink-2)' }}>{x.a}</p>
            </details>
          ))}
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
            <Link to="/faq" className="fd-link fd-muted">all questions →</Link>
            <Link to="/terms" className="fd-link fd-muted">terms →</Link>
          </div>
        </section>
      </div>
      <Footer />
    </div>
  )
}
