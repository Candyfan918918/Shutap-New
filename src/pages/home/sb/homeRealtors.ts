// The homepage's Realtors section (Dec 6 2026, Candy: "on homepage, redesign
// realtors section with demo and SEO"). It takes the place of the marker
// <!--REALTORS--> in the homepage markup (sbHomeMarkup.ts).
//
// Demo: the product's own screens with the real listing (RvDemo), placed by
// SmallBusinessHome into [data-rv-demo] once the page is on screen. Until
// then, and for a reader without scripts, a still of the demo clip shows.
//
// SEO: the heading and the links use the words agents search with (real
// estate video ideas, open house video ideas, real estate TikTok ideas); the
// eight videos are named; the two numbers are the National Association of
// REALTORS' own, as on /realtors. Everything is plain text in the page's
// HTML, built from the same constants as /realtors so a price or a video
// name cannot drift. Few words, on purpose.
import { RV_BUYERS, RV_CHART_LEADS, RV_DEFINITION, RV_DEMO_NOTE, RV_POINTS } from '@/lib/realtors/video/page-copy'
import { SHOOTS, STATUSES } from '@/lib/realtors/video/shoots'
import { SHOP_VIDEO_CAPS } from '@/lib/entitlements'
import { PLANS, usd } from '@/lib/pricing'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const TICK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>'
const HOUSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"></path><path d="M5 9.5V21h14V9.5"></path><path d="M10 21v-6h4v6"></path></svg>'

export const HOME_RE_H2 = { lead: 'Real estate video ideas,', rest: 'from your own listing.' }
export const HOME_RE_IDEAS_CAP = `${SHOOTS.length} video ideas for every listing`
const LEADS = RV_CHART_LEADS.bars[0]!
export const HOME_RE_NUMS: { n: string; what: string }[] = [
  { n: `${LEADS.n}%`, what: 'of REALTORS name social media their top lead-generating technology' },
  { n: `${RV_BUYERS.n}%`, what: RV_BUYERS.what },
]
export const HOME_RE_SRC = 'National Association of REALTORS: 2025 Technology Survey; 2026 Profile of Home Buyers and Sellers'
export const HOME_RE_PRICE = `First ${SHOP_VIDEO_CAPS.free} videos free · No card · Basic ${usd(PLANS.basic.amount)}/mo: ${SHOP_VIDEO_CAPS.basic} new video every day`
export const HOME_RE_LINKS: { text: string; href: string }[] = [
  { text: 'Open house video ideas', href: '/realtors#faq' },
  { text: 'Real estate TikTok ideas', href: '/realtors#faq' },
  { text: 'Why listing videos are hard', href: '/realtors#why' },
]

export const HOME_REALTORS_HTML = [
  '<article class="x-rv x-ch x-deep x-re" id="realtors" aria-labelledby="h-re">',
  '<div class="x-in">',
  '<div class="x-txt">',
  `<span class="x-kick"><span class="x-ic">${HOUSE}</span>Shutap for Realtors · for agents and brokerages</span>`,
  `<h2 class="x-h3" id="h-re">${esc(HOME_RE_H2.lead)} <em class="x-gig">${esc(HOME_RE_H2.rest)}</em></h2>`,
  `<p class="x-does">${esc(RV_DEFINITION)}</p>`,
  `<ul class="x-re-pts">${RV_POINTS.map((x) => `<li><i>${TICK}</i>${esc(x)}</li>`).join('')}</ul>`,
  `<p class="x-re-cap">${esc(HOME_RE_IDEAS_CAP)}</p>`,
  `<div class="x-re-ideas">${STATUSES.map((s) => `<p><b>${esc(s.name)}</b>${SHOOTS.filter((x) => x.status === s.key).map((x) => `<span>${esc(x.name)}</span>`).join('')}</p>`).join('')}</div>`,
  `<div class="x-re-nums">${HOME_RE_NUMS.map((x) => `<div><b>${esc(x.n)}</b><span>${esc(x.what)}</span></div>`).join('')}</div>`,
  `<p class="x-re-src">${esc(HOME_RE_SRC)}</p>`,
  `<p class="x-price">${esc(HOME_RE_PRICE)}</p>`,
  '<a class="x-btn x-sm x-white" href="/realtors">Make my first listing video →</a>',
  `<p class="x-re-links">${HOME_RE_LINKS.map((l) => `<a href="${l.href}">${esc(l.text)}</a>`).join('')}</p>`,
  '</div>',
  '<figure class="x-shot x-re-demo">',
  '<div class="x-re-stage" data-rv-demo><img src="/home/realtors/tour-agent-talking.jpg" alt="The Shutap for Realtors camera screen: the line to say and what to film, over the phone’s camera" loading="lazy"></div>',
  `<figcaption>${esc(RV_DEMO_NOTE)}</figcaption>`,
  '</figure>',
  '</div>',
  '</article>',
].join('\n')
