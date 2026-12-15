// Reading a listing (Nov 5 2026). Server only. Three routes behind one box:
//   1. a brokerage or IDX page: schema.org JSON-LD and Open Graph tags carry
//      address, price, beds, baths, sqft, the description and photo captions
//   2. Zillow / Redfin / Realtor.com: read the same way (Nov 8 2026: Zillow
//      links read fine in practice, see the listings table); if one of these
//      ever refuses the fetch, the fallback is "paste the text"
//   3. pasted text (an MLS sheet, the page copied): facts are pulled by regex
// Nothing is invented: a field we can't read stays null.
import type { Listing } from './listing'
import { bathsFromText, hoaFromText, lotFromText } from './video/facts'

const UA = 'Mozilla/5.0 (compatible; ShutapKit/1.0; +https://shutap.com/realtors)'
const BLOCKED_HOSTS = ['zillow.com', 'redfin.com', 'realtor.com', 'trulia.com', 'homes.com']

export type ReadResult =
  | { ok: true; listing: Listing; how: 'jsonld' | 'og' | 'text' | 'card' | 'data'; seen?: string; /** the site's own record of the listing, as text, when the page carried one (the AI reader is shown it) */ record?: string; /** the site the agent's link is on, when the listing had to be read from another site */ instead_of?: string; /** the words the facts were read from (Dec 5 2026: the video product reads more facts from them) */ text?: string }
  | { ok: false; reason: 'bad_url' | 'blocked' | 'fetch_failed' | 'nothing_found' | 'not_a_listing'; host?: string; seen?: string }

function host(u: string): string | null {
  try { return new URL(u).hostname.replace(/^www\./, '') } catch { return null }
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 400) : null)
const money = (v: unknown): string | null => {
  const n = num(v)
  return n ? '$' + Math.round(n).toLocaleString('en-US') : null
}
function stripTags(s: string): string {
  return s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
}

/** Every JSON-LD block on the page, flattened (graphs included). */
function jsonLd(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    try {
      const j = JSON.parse(m[1]!.trim())
      const items = Array.isArray(j) ? j : j && typeof j === 'object' && Array.isArray((j as any)['@graph']) ? (j as any)['@graph'] : [j]
      for (const it of items) if (it && typeof it === 'object') out.push(it as Record<string, unknown>)
    } catch { /* not json */ }
  }
  return out
}

function meta(html: string, name: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]+content=["']([^"']*)["']`, 'i')
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i')
  const m = re.exec(html) ?? re2.exec(html)
  return m ? stripTags(m[1]!) : null
}

/** Property tax, as the listing's own record states it (Nov 6 2026).
 *  Portals print a mortgage calculator ("Property taxes $170 · Home insurance
 *  …") before the facts; its number is an estimate per month, not the
 *  listing's tax. So a labelled annual amount wins ("Annual tax amount",
 *  "Tax annual amount", "Taxes (annual)"); a bare "tax $N" counts only when it
 *  is not inside a payment breakdown. */
export function taxFromText(t: string): string | undefined {
  const fmt = (n: string, per?: string) => '$' + n + (per && /^m/i.test(per) ? '/month' : '/year')
  const labelled = /\b(?:annual tax amount|tax annual amount|annual (?:property )?taxes|taxes \(annual\)|property tax(?:es)? \(annual\))\s*:?\s*\|?\s*\$\s?([0-9]{1,3}(?:,[0-9]{3})*)/i.exec(t)
  if (labelled) return fmt(labelled[1]!)
  const re = /\b(?:taxes|tax)\s*:?\s*\$\s?([0-9]{1,3}(?:,[0-9]{3})*)(?:\s*(?:\/|per|a)\s*(mo|month|yr|year))?/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    const around = t.slice(Math.max(0, m.index - 160), m.index + m[0].length + 160).toLowerCase()
    if (/principal|interest|home insurance|mortgage insurance|monthly payment|est(?:imated)?\.? payment|payment calculator|down payment|assessed/.test(around)) continue
    return fmt(m[1]!, m[2])
  }
  return undefined
}

/** A tax figure that can't be this home's (a $170 "annual" tax on a $2.4M
 *  house) is left out rather than shown: nothing added, nothing wrong. */
export function taxPlausible(taxes: string, price: string | null | undefined): boolean {
  const n = Number(taxes.replace(/[^0-9]/g, ''))
  const p = price ? Number(price.replace(/[^0-9]/g, '')) : 0
  if (!n) return false
  if (!p) return true
  const yearly = /month/.test(taxes) ? n * 12 : n
  return yearly >= p * 0.0005 && yearly <= p * 0.05
}

/** Facts from free text: an MLS sheet, a page copied, a portal page's text.
 *  Exact, not guessed: the price is the dollar figure that sits closest to
 *  the beds / baths / sqft block (that is where every portal prints the list
 *  price; fees and taxes sit elsewhere), never a per-month or per-year figure. */
export function factsFromText(text: string): Partial<Listing> {
  const t = text.replace(/\s+/g, ' ')
  const out: Partial<Listing> = {}
  const beds = /([0-9]+(?:\.[0-9])?)\s*(?:bd|bds|bed|beds|bedrooms?|br)\b/i.exec(t)
  if (beds) out.beds = num(beds[1])
  // the baths: the listing's own labelled count first (Dec 14 2026; see bathsFromText)
  const baths = bathsFromText(t)
  if (baths) out.baths = baths
  // living area, not the lot: skip a figure labelled lot
  const sqRe = /(?<![\d,])([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{3,5})\s*(lot\s*)?(?:sq\.?\s?ft|sqft|square feet)/gi
  let sm: RegExpExecArray | null
  while ((sm = sqRe.exec(t))) {
    const before = t.slice(Math.max(0, sm.index - 12), sm.index).toLowerCase()
    const after = t.slice(sm.index, sm.index + sm[0].length + 6).toLowerCase()
    if (sm[2] || /\blot\b/.test(before) || /lot\s*sq/.test(after)) { if (out.lot_sqft === undefined) out.lot_sqft = num(sm[1]); continue }
    if (out.sqft === undefined) out.sqft = num(sm[1])
  }
  // a lot the listing labels, in acres or square feet, wins over a loose figure (Dec 14 2026)
  const lot = lotFromText(t)
  if (lot) out.lot_sqft = lot.sqft
  const hoa = hoaFromText(t)
  if (hoa) out.hoa = hoa
  const taxes = taxFromText(t)
  if (taxes) out.taxes = taxes
  const built = /(?:built(?: in)?|year built)[:\s]+((?:18|19|20)[0-9]{2})\b/i.exec(t)
  if (built) out.year_built = num(built[1])
  // the price: every $ figure that is not per month/year/sqft; pick the one
  // nearest the facts block (beds or sqft), else the largest
  const anchor = beds?.index ?? (out.sqft ? t.search(/sq\.?\s?ft|sqft|square feet/i) : -1)
  const priceRe = /\$\s?([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{4,9})(?!\s*(?:\/|per|a)\s*(?:mo|month|sqft|sq|yr|year|night|day))/gi
  const prices: { n: number; i: number }[] = []
  let pm: RegExpExecArray | null
  while ((pm = priceRe.exec(t))) {
    const n = Number(pm[1]!.replace(/,/g, ''))
    const ctx = t.slice(Math.max(0, pm.index - 24), pm.index).toLowerCase()
    if (/\b(hoa|tax|taxes|fee|fees|dues|deposit|insurance|save|off)\b/.test(ctx)) continue
    prices.push({ n, i: pm.index })
  }
  if (prices.length) {
    const best = anchor >= 0 ? prices.reduce((b, p) => (Math.abs(p.i - anchor) < Math.abs(b.i - anchor) ? p : b)) : prices.reduce((b, p) => (p.n > b.n ? p : b))
    out.price = '$' + best.n.toLocaleString('en-US')
  }
  if (out.taxes && !taxPlausible(out.taxes, out.price)) delete out.taxes
  const addr = /\b([0-9]{1,6}[A-Za-z]?\s+[A-Z][A-Za-z0-9.' ]{2,40}\s(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ct|Court|Ln|Lane|Way|Blvd|Boulevard|Pl|Place|Ter|Terrace|Cir|Circle|Hwy|Highway|Pkwy|Parkway|Trl|Trail|Loop|Walk)\b\.?(?:\s?(?:#|Unit|Apt)\s?[A-Za-z0-9-]+)?)/.exec(t)
  if (addr) out.address = addr[1]!.trim()
  // "San Mateo, CA 94401" · "Atherton, California 94027"
  // the city is the word(s) right before ", <State> <zip>"; when the street
  // address runs straight into it (a portal header), it starts after the
  // street suffix
  const city = /([A-Z][A-Za-z.' ]{2,30}?),\s*(?:[A-Z]{2}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)\s+[0-9]{5}\b/.exec(t)
  if (city) {
    let c = city[1]!.trim()
    const cut = /\b(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ct|Court|Ln|Lane|Way|Blvd|Boulevard|Pl|Place|Ter|Terrace|Cir|Circle|Hwy|Pkwy|Trl|Loop|Walk)\.?\s+(.+)$/.exec(c)
    if (cut) c = cut[1]!.trim()
    if (c && !/\d/.test(c)) out.city = c
  }
  return out
}


/** A results page that lists many homes (an MLS "Matrix" portal link an
 *  agent sends a client, a brokerage search page). Each home is one card;
 *  the "#3" at the end of the link is the card the agent was looking at
 *  (1-based). Fields are read from the card's own labels, so the price is
 *  the card's price and never a filter-menu option. */
export function cardsFromHtml(html: string): string[] {
  const starts: number[] = []
  const re = /<div[^>]+class="[^"]*\bmultiLineDisplay\b[^"]*"/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) starts.push(m.index)
  if (!starts.length) return []
  const out: string[] = []
  for (let i = 0; i < starts.length; i++) {
    const raw = html.slice(starts[i]!, starts[i + 1] ?? starts[i]! + 60000)
    const text = raw
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' | ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
      .replace(/(\s*\|\s*)+/g, ' | ').replace(/\s+/g, ' ').trim()
    // a real card has a price or an address; menus and headers don't
    if (/\$\s?[0-9]{1,3}(?:,[0-9]{3})+/.test(text) && /\b(Beds?|SqFt|Baths?)\b/i.test(text)) out.push(text)
  }
  return out
}

/** Which card the link points at: "...#3" → 2. Default the first. */
export function cardIndexFromUrl(url: string): number {
  const m = /#(\d{1,3})$/.exec(url)
  const n = m ? Number(m[1]) - 1 : 0
  return n >= 0 ? n : 0
}

/** Facts from one card's text, read label by label ("2 | Beds", "1,340 |
 *  SqFt", "5,000 | Lot SqFt", "Built in | 1957"). Nothing is guessed. */
export function factsFromCard(text: string): Partial<Listing> {
  const out: Partial<Listing> = {}
  const t = text
  const grab = (re: RegExp) => re.exec(t)?.[1] ?? null
  const money = grab(/\$\s?([0-9]{1,3}(?:,[0-9]{3})+)(?!\s*\/)/)
  if (money) out.price = '$' + money
  out.beds = num(grab(/\b([0-9]{1,2})\s*\|\s*Beds?\b/i))
  const full = grab(/\b([0-9]{1,2})\s*\|\s*Full Baths?\b/i)
  const half = grab(/\b([0-9]{1,2})\s*\|\s*Half Baths?\b/i)
  const baths = grab(/\b([0-9]{1,2}(?:\.[0-9])?)\s*\|\s*Baths?\b/i)
  out.baths = full ? (num(full) ?? 0) + (half ? (num(half) ?? 0) * 0.5 : 0) : num(baths)
  out.sqft = num(grab(/\b([0-9]{1,3}(?:,[0-9]{3})*|[0-9]{3,5})\s*\|\s*SqFt\b/i))
  out.lot_sqft = num(grab(/\b([0-9]{1,3}(?:,[0-9]{3})*|[0-9]{3,6})\s*\|\s*Lot SqFt\b/i))
  const lotAcres = grab(/\b([0-9]+(?:\.[0-9]+)?)\s*\|\s*(?:Lot )?Acres?\b/i)
  if (!out.lot_sqft && lotAcres) out.lot_sqft = Math.round(Number(lotAcres) * 43560)
  out.year_built = num(grab(/Built in\s*\|\s*((?:18|19|20)[0-9]{2})\b/i) ?? grab(/Year Built\s*:?\s*\|?\s*((?:18|19|20)[0-9]{2})\b/i))
  out.mls = grab(/MLS\s*#?\s*:?\s*\|\s*([A-Z]{0,4}[0-9]{6,12})\b/i)
  out.status = grab(/\|\s*(Active|Pending|Contingent|Sold|Coming Soon|Active Under Contract)\s*\|/i)
  // "230 Selby Ln | Atherton, California 94027"
  const addr = /\|\s*([0-9]{1,6}[A-Za-z]?\s+[A-Za-z0-9.' ]{2,60}?)\s*\|\s*([A-Z][A-Za-z.' ]{2,40}?),\s*(?:[A-Z]{2}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)\s+[0-9]{5}\b/.exec(t)
  if (addr) { out.address = addr[1]!.trim(); out.city = addr[2]!.trim() }
  // open houses: "In Person | 11/07/2026 | 2:00PM-4:00PM"
  const oh: string[] = []
  const ohRe = /\b((?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12][0-9]|3[01])\/20[0-9]{2})\s*\|\s*([0-9]{1,2}:[0-9]{2}\s?[AP]M\s?[-–]\s?[0-9]{1,2}:[0-9]{2}\s?[AP]M)/gi
  let om: RegExpExecArray | null
  while ((om = ohRe.exec(t)) && oh.length < 10) oh.push(`${om[1]} ${om[2]!.replace(/\s+/g, '')}`)
  out.open_houses = oh
  const hoa = /\bHOA(?:\s*(?:Fee|Dues))?\s*\|?\s*\$\s?([0-9]{1,3}(?:,[0-9]{3})*)/i.exec(t)
  if (hoa) out.hoa = '$' + hoa[1] + '/month'
  // the description is the longest prose run (sentences, not labels)
  const prose = t.split(' | ').map((x) => x.trim()).filter((x) => x.length > 60 && /[a-z]{3}/.test(x) && !/\$/.test(x))
  if (prose.length) out.description = prose.sort((a, b) => b.length - a.length)[0]!.slice(0, 3000)
  return out
}

const LD_TYPE: [RegExp, string][] = [[/single\s*family|\bhouse\b|singlefamilyresidence/i, 'Single family'], [/condo/i, 'Condo'], [/town\s*(?:house|home)/i, 'Townhouse'], [/multi\s*-?\s*family|duplex|triplex/i, 'Multi-family'], [/co-?op/i, 'Co-op'], [/manufactured|mobile/i, 'Manufactured home'], [/\bland\b|\blot\b/i, 'Vacant land']]

/** A listing's structured record (schema.org), the way Redfin, Realtor.com,
 *  Homes.com and most brokerage sites publish it: the same values their
 *  fact boxes show. Dec 14 2026: the home's facts often sit one level down
 *  (Redfin lists a "RealEstateListing" whose home is its `mainEntity`), so
 *  the home is read from there, with the price from the offer. `labels` is
 *  the rest of the record written out as labelled values (its type,
 *  parking and lot in the listing's own unit) for the fact sheet. */
export function fromJsonLd(items: Record<string, unknown>[]): (Partial<Listing> & { labels?: string }) | null {
  const typed = (it: Record<string, unknown>) => String(it['@type'] ?? '').toLowerCase()
  const top = items.find((it) => /(singlefamilyresidence|house|apartment|residence|accommodation|realestatelisting|product|offer)/.test(typed(it))) as Record<string, any> | undefined
  if (!top) return null
  const inner = [top.mainEntity, top.itemOffered, top.about].find((x) => x && typeof x === 'object' && !Array.isArray(x)) as Record<string, any> | undefined
  // the home's own fields win; the listing's fill what the home leaves out
  const re: Record<string, any> = { ...top, ...(inner ?? {}) }
  const out: Partial<Listing> & { labels?: string } = {}
  const addr = (re.address ?? top.address) as Record<string, unknown> | string | undefined
  if (typeof addr === 'string') out.address = str(addr)
  else if (addr && typeof addr === 'object') {
    out.address = str(addr.streetAddress) ?? null
    out.city = str(addr.addressLocality) ?? null
  }
  const offer = [top.offers, re.offers].map((o) => (Array.isArray(o) ? o[0] : o)).find((o) => o && typeof o === 'object') as Record<string, any> | undefined
  out.price = money(offer?.price ?? re.price ?? top.price) ?? null
  out.beds = num(re.numberOfBedrooms ?? re.numberOfRooms) ?? null
  const full = num(re.numberOfFullBathrooms)
  const part = num(re.numberOfPartialBathrooms)
  out.baths = num(re.numberOfBathroomsTotal) ?? (full ? full + (part ?? 0) * 0.5 : null)
  const size = re.floorSize
  out.sqft = num(size && typeof size === 'object' ? size.value : size) ?? null
  out.year_built = num(re.yearBuilt) ?? null
  const words = str(typeof re.description === 'string' ? re.description : top.description)
  out.description = words ? stripTags(String(typeof re.description === 'string' ? re.description : top.description)).slice(0, 3000) : ''
  const imgs = re.image
  const list = Array.isArray(imgs) ? imgs : imgs ? [imgs] : []
  out.photos = list.map((i: any) => str(typeof i === 'string' ? '' : i?.caption ?? i?.name ?? i?.description)).filter(Boolean).slice(0, 20) as string[]
  // the lot, in the unit the record gives
  const labels: string[] = []
  const lotV = re.lotSize
  const lotN = num(lotV && typeof lotV === 'object' ? lotV.value : lotV)
  if (lotN) {
    const unit = String((lotV && typeof lotV === 'object' ? lotV.unitText ?? lotV.unitCode : '') ?? '')
    const said = /acr/i.test(unit) ? `${lotN} acres` : /ftk|sq|feet|foot/i.test(unit) || lotN > 400 ? `${Math.round(lotN).toLocaleString('en-US')} sq ft` : ''
    const lot = said ? lotFromText(`Lot size: ${said}`) : null
    if (lot) { out.lot_sqft = lot.sqft; labels.push(`Lot size: ${lot.said}`) }
  }
  const kind = [re.accommodationCategory, inner ? inner['@type'] : top['@type']].map((x) => String(Array.isArray(x) ? x.join(' ') : x ?? '')).join(' ')
  const type = LD_TYPE.find(([rx]) => rx.test(kind))?.[1]
  if (type) labels.push(`Home type: ${type}`)
  for (const f of Array.isArray(re.amenityFeature) ? re.amenityFeature : []) {
    const name = str(f?.name)
    if (name && f?.value !== false && /^parking\s*:/i.test(name)) { labels.push(name.replace(/\s*[|;].*$/, '')); break }
  }
  if (labels.length) out.labels = labels.join(' | ')
  return out
}

const ZILLOW_TYPE: Record<string, string> = { SINGLE_FAMILY: 'Single family', CONDO: 'Condo', TOWNHOUSE: 'Townhouse', MULTI_FAMILY: 'Multi-family', MANUFACTURED: 'Manufactured home', LOT: 'Vacant land' }
const ZILLOW_STATUS: Record<string, string> = { FOR_SALE: 'Active', PENDING: 'Pending', SOLD: 'Sold', RECENTLY_SOLD: 'Sold' }

/** A Zillow listing page carries the listing's own record as data: the same
 *  values its "Facts & features" boxes show (Dec 14 2026; Candy: "why don't
 *  you just crawl those fixed boxes for accuracy?"). Reading that record is
 *  exact where reading the page's words is a match on phrasing: the baths,
 *  the lot and the HOA come as fields, not as text to interpret.
 *
 *  The record sits in the page's data block, some of it as data written
 *  inside a string, so strings that hold data are opened too. The home is
 *  the one whose id is in the link. Null when the page has no such record
 *  (the page changed, or it is not a listing): the words are read instead. */
export function fromZillowData(html: string, url: string): ReadResult | null {
  const m = /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html)
  if (!m) return null
  let root: unknown
  try { root = JSON.parse(m[1]!) } catch { return null }
  const want = /(\d+)_zpid/.exec(url)?.[1] ?? null
  const hit: { home: Record<string, any> | null; other: Record<string, any> | null } = { home: null, other: null }
  const walk = (v: unknown, depth: number): void => {
    if (hit.home || depth > 16 || v === null || v === undefined) return
    if (typeof v === 'string') {
      if (v.length > 200 && (v[0] === '{' || v[0] === '[')) { try { walk(JSON.parse(v), depth + 1) } catch { /* words, not data */ } }
      return
    }
    if (typeof v !== 'object') return
    if (!Array.isArray(v)) {
      const o = v as Record<string, any>
      if (o.resoFacts && typeof o.resoFacts === 'object' && (o.price || o.address)) {
        if (!want || String(o.zpid) === want) { hit.home = o; return }
        hit.other ??= o
      }
    }
    for (const x of Array.isArray(v) ? v : Object.values(v as object)) walk(x, depth + 1)
  }
  walk(root, 0)
  // the link names a home: only that home's record will do
  const p: Record<string, any> | null = hit.home ?? (want ? null : hit.other)
  if (!p) return null
  const r = (p.resoFacts ?? {}) as Record<string, any>
  const a = (p.address ?? {}) as Record<string, any>
  const street = str(a.streetAddress ?? p.streetAddress)
  const price = money(p.price)
  if (!street && !price) return null
  // the lot, in the unit the listing uses
  const lotSaid = str(r.lotSize) ?? (num(p.lotAreaValue) && str(p.lotAreaUnits) ? `${Math.round(num(p.lotAreaValue)! * 100) / 100} ${p.lotAreaUnits}` : null)
  const lot = lotSaid ? lotFromText(`Lot size: ${lotSaid}`) : null
  // the HOA, per month: the record's own monthly figure, else its fee divided down ("$260 annually" is $22/month)
  const fee = str(r.hoaFee ?? r.associationFee)
  const hoa = r.hasAssociation === false ? null : (num(p.monthlyHoaFee) ? `$${Math.round(num(p.monthlyHoaFee)!).toLocaleString('en-US')}/month` : null) ?? (fee ? hoaFromText(`HOA fee: ${fee}`) : null)
  // the schools: the ones the listing's own fields name, else the ones its page lists by name. A district comes glued
  // in the record ("PortolaValleyElementary"), so it is spaced out, and used only when no school is named (Dec 14 2026).
  const spaced = (v: unknown) => (str(v) ?? '').replace(/([a-z])([A-Z])/g, '$1 $2')
  const own = [r.elementarySchool, r.middleOrJuniorSchool, r.highSchool].map(spaced).filter((x) => x && !/^(?:other|none|n\/a|call|tbd)/i.test(x))
  const listed = (Array.isArray(p.assignedSchools) && p.assignedSchools.length ? p.assignedSchools : Array.isArray(p.schools) ? p.schools : []).map((x: any) => str(x?.name)).filter(Boolean) as string[]
  const schoolNames = [...new Set(own.length ? own : listed)].slice(0, 3)
  const district = spaced(r.elementarySchoolDistrict ?? r.highSchoolDistrict)
  const full = num(r.bathroomsFull)
  const half = num(r.bathroomsHalf)
  const baths = num(p.bathrooms ?? r.bathrooms) ?? (full ? full + (half ?? 0) * 0.5 : null)
  const description = str(typeof p.description === 'string' ? p.description.slice(0, 400) : null) ? String(p.description).replace(/\s+/g, ' ').trim().slice(0, 3000) : ''
  const listing: Listing = {
    source: 'zillow.com', url,
    address: street, city: str(a.city ?? p.city),
    price, beds: num(p.bedrooms ?? r.bedrooms), baths,
    sqft: num(p.livingArea ?? p.livingAreaValue) ?? num(r.livingArea), year_built: num(p.yearBuilt ?? r.yearBuilt),
    hoa, taxes: null, lot_sqft: lot?.sqft ?? (str(p.lotAreaUnits) && /sq/i.test(p.lotAreaUnits) ? num(p.lotAreaValue) : null),
    schools: schoolNames.join(' · ').slice(0, 200) || null,
    mls: str(p.attributionInfo?.mlsId ?? p.mlsid), status: ZILLOW_STATUS[String(p.homeStatus ?? '')] ?? null,
    open_houses: [], description, photos: [], note: '',
  }
  // the rest of the record, written out as labelled values: the fact sheet reads its type, parking, neighborhood and schools from labels
  const type = ZILLOW_TYPE[String(p.homeType ?? '')] ?? str(p.propertyTypeDimension)
  const garage = num(r.garageParkingCapacity)
  const parking = garage ? null : Array.isArray(r.parkingFeatures) ? r.parkingFeatures.filter((x: unknown) => typeof x === 'string').slice(0, 3).join(' / ') : null
  const labelled = [
    type && `Home type: ${type}`,
    garage && garage < 10 && `Garage spaces: ${Math.round(garage)}`,
    parking && `Parking: ${parking}`,
    lotSaid && `Lot size: ${lotSaid}`,
    str(r.subdivisionName ?? a.subdivision ?? a.neighborhood) && `Subdivision: ${str(r.subdivisionName ?? a.subdivision ?? a.neighborhood)}`,
    !schoolNames.length && district && `School District: ${district}`,
  ].filter(Boolean).join(' | ')
  // the record as the AI reader is shown it: its plain values, and the listing's facts section
  const plain = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== null && v !== '' && (typeof v === 'string' ? v.length < 300 : typeof v === 'number' || typeof v === 'boolean' || (Array.isArray(v) && v.length < 12 && v.every((x) => typeof x === 'string'))) && !/url|photo|image|token|id$|^zpid|latitude|longitude|zestimate|tax|mortgage|rent/i.test(k)))
  const factsShown = Object.fromEntries(Object.entries(plain(r)).map(([k, v]) => [k, /School/.test(k) && typeof v === 'string' ? spaced(v) : v]))
  const record = JSON.stringify({ ...plain(p), ...(schoolNames.length ? { schools: schoolNames } : {}), address: plain(a), facts: factsShown }).slice(0, 9000)
  return { ok: true, listing, how: 'data', seen: `zillow record · ${Object.keys(p).length} fields`, text: labelled, record }
}

const title = (s: string) => s.split(/[-\s]+/).filter(Boolean).map((w) => (/^\d/.test(w) ? w.toUpperCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase())).join(' ')

/** The home a listing link names, read from the link itself: the big
 *  listing sites put the street address in the address of the page. Used to
 *  find the same listing on a site that lets Shutap read it when the
 *  agent's own site refuses (Dec 14 2026; Candy: "if AI cannot read the
 *  listing, gets blocked, use other methods"). Null when the link does not
 *  say. `zpid` is Zillow's own id for the home, which a Trulia link carries. */
export function homeFromLink(url: string): { street: string; city: string; state: string; zip: string; zpid?: string } | null {
  let u: URL
  try { u = new URL(url) } catch { return null }
  const h = u.hostname.replace(/^www\./, '')
  const seg = u.pathname.split('/').filter(Boolean).map((x) => decodeURIComponent(x))
  if (h.endsWith('redfin.com')) {
    // /CA/Woodside/120-Summerhill-Ln-94062/home/2032481
    const i = seg.findIndex((x) => /^[A-Z]{2}$/.test(x))
    const m = i >= 0 && seg[i + 2] ? /^(\d[\w-]*?)-(\d{5})$/.exec(seg[i + 2]!) : null
    if (m && seg[i + 1]) return { street: title(m[1]!), city: title(seg[i + 1]!), state: seg[i]!, zip: m[2]! }
  }
  if (h.endsWith('realtor.com')) {
    // /realestateandhomes-detail/120-Summerhill-Ln_Woodside_CA_94062_M17265-48243
    const m = /^(\d[^_]*)_([^_]+)_([A-Z]{2})_(\d{5})/.exec(seg[1] ?? '')
    if (seg[0] === 'realestateandhomes-detail' && m) return { street: title(m[1]!), city: title(m[2]!), state: m[3]!, zip: m[4]! }
  }
  if (h.endsWith('trulia.com')) {
    // /home/120-summerhill-ln-woodside-ca-94062-15590802 (the last number is Zillow's id)
    const m = /^(\d[\w-]*?)-([a-z]{2})-(\d{5})-(\d{5,12})$/.exec(seg[1] ?? '')
    if (seg[0] === 'home' && m) return { street: title(m[1]!), city: '', state: m[2]!.toUpperCase(), zip: m[3]!, zpid: m[4]! }
  }
  return null
}

/** Is the listing that was read the home the link named? The street number
 *  and the first word of the street must match. */
export function sameHome(named: string, read: string | null | undefined): boolean {
  const key = (s: string) => { const m = /(\d+[a-z]?)\s+([a-z0-9]+)/i.exec(s.replace(/[.,#]/g, ' ')); return m ? `${m[1]} ${m[2]}`.toLowerCase() : '' }
  const a = key(named), b = key(read ?? '')
  return !!a && a === b
}

/** Zillow counts a half bath as one bath ("5 baths" for 4 full and 1 half);
 *  Redfin, Realtor.com and the MLS count it as a half ("4.5"). When a listing
 *  is read from Zillow in place of the agent's own site, the baths are counted
 *  the way that site shows them, so the sheet matches the page the agent
 *  pasted (Dec 14 2026). Only when the record's full and half counts add up
 *  to its total; otherwise the total stands. */
export function halfBathsAsHalves<T extends Extract<ReadResult, { ok: true }>>(z: T): T {
  if (!z.record) return z
  let rec: any
  try { rec = JSON.parse(z.record) } catch { return z }
  const f = rec?.facts ?? {}
  const full = Number(f.bathroomsFull), half = Number(f.bathroomsHalf), total = Number(rec?.bathrooms ?? f.bathrooms)
  if (!(full > 0 && half > 0 && full + half === total)) return z
  const baths = full + half * 0.5
  rec.bathrooms = baths
  for (const k of ['bathrooms', 'bathroomsFloat']) delete f[k]
  return { ...z, listing: { ...z.listing, baths }, record: JSON.stringify(rec) }
}

/** Read a listing from a URL. The page is fetched once, briefly. When the
 *  agent's site refuses and the link names the home, the same listing is
 *  read from Zillow instead, and only kept if it is the same address. */
export async function readListingUrl(url: string): Promise<ReadResult> {
  const h = host(url)
  if (!h || !/^https?:$/.test(new URL(url).protocol)) return { ok: false, reason: 'bad_url' }
  if (BLOCKED_HOSTS.some((b) => h === b || h.endsWith('.' + b))) {
    // try once anyway: some pages do answer; most don't
    const r = await tryFetch(url, h)
    if (r.ok) return r
    const home = h.endsWith('zillow.com') ? null : homeFromLink(url)
    if (home) {
      const z = await readFromZillowByAddress(home)
      if (z) { const c = halfBathsAsHalves(z); return { ...c, listing: { ...c.listing, url }, instead_of: h, seen: `${h} refused · ${z.seen ?? ''}` } }
    }
    return { ok: false, reason: 'blocked', host: h }
  }
  return tryFetch(url, h)
}

/** The same home on Zillow, found by its address (or by Zillow's own id when
 *  the link carries one). Kept only when the street number and street name
 *  match. Also run by the daily check (realtors/health), so the day this
 *  route stops working is the day the founder hears. */
export async function readFromZillowByAddress(home: { street: string; city: string; state: string; zip: string; zpid?: string }): Promise<Extract<ReadResult, { ok: true }> | null> {
  const slug = [home.street, home.city, home.state, home.zip].filter(Boolean).join(' ').replace(/\s+/g, '-')
  const other = home.zpid ? `https://www.zillow.com/homedetails/${home.zpid}_zpid/` : `https://www.zillow.com/homes/${encodeURIComponent(slug)}_rb/`
  const z = await tryFetch(other, 'zillow.com')
  return z.ok && sameHome(home.street, z.listing.address) ? z : null
}

/** One brief, plain request for a page, saying honestly that it is Shutap. */
export async function fetchPage(url: string): Promise<{ html: string; url: string } | null> {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 9000)
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, redirect: 'follow', signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) return null
    return { html: (await res.text()).slice(0, 1_500_000), url: res.url || url }
  } catch {
    return null
  }
}

async function tryFetch(url: string, h: string): Promise<ReadResult> {
  const page = await fetchPage(url)
  if (!page) return { ok: false, reason: 'fetch_failed', host: h }
  // where the link ended up (an address link on Zillow lands on the home's own page)
  if (host(page.url) === h) url = page.url
  return readPage(page.html, url, h)
}

/** Read a listing from a page already fetched: the site's own record first
 *  (Zillow's data, a schema.org record), the page's words for what the
 *  record leaves out. No network, so it is tested with real page shapes. */
export function readPage(html: string, url: string, h: string): ReadResult {
  // Zillow: the listing's own record, when the page carries it (exact); else its words, below
  if (h === 'zillow.com' || h.endsWith('.zillow.com')) {
    const z = fromZillowData(html, url)
    if (z) return z
  }
  const base: Listing = { source: h, url, address: null, city: null, price: null, beds: null, baths: null, sqft: null, year_built: null, hoa: null, taxes: null, lot_sqft: null, mls: null, status: null, open_houses: [], description: '', photos: [], note: '' }
  // a results page with many homes: read the one card the link points at
  const cards = cardsFromHtml(html)
  if (cards.length) {
    const idx = Math.min(cardIndexFromUrl(url), cards.length - 1)
    const facts = factsFromCard(cards[idx]!)
    const listing: Listing = { ...base, ...facts } as Listing
    const seen = `${cards.length} homes on this page · reading #${idx + 1} · ${cards[idx]!.slice(0, 300)}`
    if (listing.price || listing.address) return { ok: true, listing, how: 'card', seen, text: cards[idx]!.slice(0, 20000) }
  }
  const ld = fromJsonLd(jsonLd(html))
  const ogTitle = meta(html, 'og:title')
  const ogDesc = meta(html, 'og:description') ?? meta(html, 'description')
  // A page that is all script and boilerplate (an MLS portal, a map app)
  // gives numbers that are not the listing's. Read facts from the page text
  // only when there is real text; otherwise from the OG tags alone.
  const bodyText = stripTags(html)
  const words = bodyText.split(/\s+/).length
  const thin = words < 120
  const seen = `${words} words of page text · title: ${ogTitle ?? meta(html, 'title') ?? '(none)'} · ${bodyText.slice(0, 240)}`
  const textFacts = factsFromText([ogTitle ?? '', ogDesc ?? '', thin ? '' : bodyText.slice(0, 20000)].join(' '))
  const ldLabels = ld?.labels ?? ''
  if (ld) delete ld.labels
  // the record as the AI reader is shown it (pictures and maps left out)
  const ldRecord = ld ? JSON.stringify(jsonLd(html).filter((it) => /(residence|house|apartment|accommodation|realestatelisting|product|offer)/i.test(String(it['@type'] ?? ''))), (k, v) => (/^(?:image|photo|geo|hasMap|url|logo)$/i.test(k) ? undefined : v)).slice(0, 9000) : ''
  const merged: Listing = { ...base, ...textFacts, ...(ld ? Object.fromEntries(Object.entries(ld).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length))) : {}) } as Listing
  if (!merged.description) merged.description = ogDesc ?? ''
  if (!merged.address && ogTitle && /\d/.test(ogTitle)) merged.address = ogTitle.split('|')[0]!.trim().slice(0, 120)
  const found = [merged.address, merged.price, merged.beds, merged.description].filter(Boolean).length
  // a thin page with no description and no structured data is a guess, not a read
  if (found < 2 || (thin && !ld && !merged.description)) return { ok: false, reason: 'nothing_found', host: h, seen }
  // the record's own labelled values come first: the fact sheet reads them before the page's words
  return { ok: true, listing: merged, how: ld ? 'jsonld' : 'og', seen, text: [ldLabels ? `${ldLabels} |` : '', ogTitle ?? '', ogDesc ?? '', merged.description, thin ? '' : bodyText.slice(0, 20000)].join(' '), ...(ldRecord ? { record: ldRecord } : {}) }
}

/** Read a listing from pasted text. */
export function readListingText(text: string, source = 'pasted'): ReadResult {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length < 40) return { ok: false, reason: 'nothing_found' }
  const facts = factsFromText(clean)
  const listing: Listing = { source, url: null, address: null, city: null, price: null, beds: null, baths: null, sqft: null, year_built: null, hoa: null, taxes: null, lot_sqft: null, mls: null, status: null, open_houses: [], description: clean.slice(0, 3000), photos: [], note: '', ...facts }
  if (![listing.price, listing.beds, listing.address, listing.sqft].some(Boolean)) return { ok: false, reason: 'not_a_listing' }
  return { ok: true, listing, how: 'text', text: clean.slice(0, 20000) }
}
