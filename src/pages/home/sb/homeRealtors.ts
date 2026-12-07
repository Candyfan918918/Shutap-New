// The homepage's Realtors section (Dec 6 2026, Candy: "on homepage, redesign
// realtors section with demo and SEO"). It takes the place of the marker
// <!--REALTORS--> in the homepage markup (sbHomeMarkup.ts).
//
// Demo (Candy, the same evening: "add a demo section on homepage for
// realtors too, just as small business"): a row of six phones, one for each
// step, as the small business section has. Each phone is the product's own
// screen with the real listing (DemoScreen), placed by SmallBusinessHome into
// its [data-rv-screen] box once the page is on screen; the step's name and
// one line under it are plain text in the page.
//
// SEO: the heading and the links use the words agents search with (real
// estate video ideas, open house video ideas, real estate TikTok ideas); the
// eight videos are named; the two numbers are the National Association of
// REALTORS' own, as on /realtors. Everything is plain text in the page's
// HTML, built from the same constants as /realtors so a price or a video
// name cannot drift. Few words, on purpose.
import { RV_BUYERS, RV_CHART_LEADS, RV_DEFINITION, RV_DEMO_NOTE, RV_DEMO_STEPS, RV_POINTS } from '@/lib/realtors/video/page-copy'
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

/** The six phones: which demo screen each shows (its place in the demo's own list) and the line under it. The names are the demo's own captions. */
export const HOME_RE_SCREENS: { at: number; line: string }[] = [
  { at: 0, line: 'Zillow, Redfin, Realtor.com or your brokerage page.' },
  { at: 1, line: 'Fix anything that is wrong. Your script uses only these facts.' },
  { at: 2, line: 'Just listed, open house or a price change.' },
  { at: 4, line: 'Tap Funnier, edit a line, or lock it.' },
  { at: 6, line: 'Your line, how to say it and what to film.' },
  { at: 9, line: 'Your clips, joined on your phone, ready to post.' },
]

export const HOME_REALTORS_HTML = [
  '<article class="x-rv x-ch x-deep x-re" id="realtors" aria-labelledby="h-re">',
  '<div class="x-in">',
  '<div class="x-re-top">',
  '<div class="x-txt">',
  `<span class="x-kick"><span class="x-ic">${HOUSE}</span>Shutap for Realtors · for agents and brokerages</span>`,
  `<h2 class="x-h3" id="h-re">${esc(HOME_RE_H2.lead)} <em class="x-gig">${esc(HOME_RE_H2.rest)}</em></h2>`,
  `<p class="x-does">${esc(RV_DEFINITION)}</p>`,
  `<ul class="x-re-pts">${RV_POINTS.map((x) => `<li><i>${TICK}</i>${esc(x)}</li>`).join('')}</ul>`,
  '</div>',
  '<div class="x-re-side">',
  `<p class="x-re-cap">${esc(HOME_RE_IDEAS_CAP)}</p>`,
  `<div class="x-re-ideas">${STATUSES.map((s) => `<p><b>${esc(s.name)}</b>${SHOOTS.filter((x) => x.status === s.key).map((x) => `<span>${esc(x.name)}</span>`).join('')}</p>`).join('')}</div>`,
  `<div class="x-re-nums">${HOME_RE_NUMS.map((x) => `<div><b>${esc(x.n)}</b><span>${esc(x.what)}</span></div>`).join('')}</div>`,
  `<p class="x-re-src">${esc(HOME_RE_SRC)}</p>`,
  '</div>',
  '</div>',
  '<p class="x-re-cap x-re-how">How it works, in six screens</p>',
  `<ol class="x-re-reel">${HOME_RE_SCREENS.map((x, i) => `<li><div class="x-re-ph" data-rv-screen="${x.at}"></div><h3><b>${i + 1}</b>${esc(RV_DEMO_STEPS[i] ?? '')}</h3><p>${esc(x.line)}</p></li>`).join('')}</ol>`,
  `<p class="x-re-note">${esc(RV_DEMO_NOTE)}</p>`,
  '<div class="x-re-end">',
  `<p class="x-price">${esc(HOME_RE_PRICE)}</p>`,
  '<a class="x-btn x-sm x-white" href="/realtors">Make my first listing video →</a>',
  `<p class="x-re-links">${HOME_RE_LINKS.map((l) => `<a href="${l.href}">${esc(l.text)}</a>`).join('')}</p>`,
  '</div>',
  '</div>',
  '</article>',
].join('\n')
