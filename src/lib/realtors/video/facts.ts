// Shutap for Realtors, the video product (Dec 5 2026): the fact sheet.
// "Is this the listing?" shows these facts and the agent can change every
// one. Every script is written from the sheet as the agent left it and from
// nothing else. Pure and safe in the browser.
//
// Nothing is invented: a fact the listing does not state stays empty, and a
// "your videos can mention" chip is offered only when its words are in the
// listing's own text.
import type { Listing } from '../listing'
import type { SaleStatus } from './shoots'

/** The sheet, in the order the screen shows it. Every value is text, because
 *  the agent types over it. */
export const FACT_FIELDS = [
  { key: 'address', label: 'Address', wide: true, max: 160 },
  { key: 'price', label: 'Price', wide: false, max: 24 },
  { key: 'beds', label: 'Beds', wide: false, max: 8 },
  { key: 'baths', label: 'Baths', wide: false, max: 8 },
  { key: 'home', label: 'Home size', wide: false, max: 24 },
  { key: 'lot', label: 'Lot size', wide: false, max: 24 },
  { key: 'year', label: 'Year built', wide: false, max: 8 },
  { key: 'type', label: 'Type', wide: false, max: 40 },
  { key: 'hoa', label: 'HOA', wide: false, max: 30 },
  { key: 'parking', label: 'Parking', wide: false, max: 60 },
  { key: 'city', label: 'City', wide: false, max: 80 },
  { key: 'neighborhood', label: 'Neighborhood', wide: true, max: 80 },
  { key: 'schools', label: 'Schools named in the listing', wide: true, max: 200 },
  { key: 'open_house', label: 'Open house', wide: true, max: 160 },
] as const
export type FactKey = (typeof FACT_FIELDS)[number]['key']
export type Facts = Record<FactKey, string>
export const FACT_KEYS = FACT_FIELDS.map((f) => f.key) as [FactKey, ...FactKey[]]
export const EMPTY_FACTS: Facts = Object.fromEntries(FACT_KEYS.map((k) => [k, ''])) as Facts

/** Chips: short lines, a handful of them. */
export const CHIP_MAX = 40
export const DETAILS_MAX = 12
export const SAY_MAX = 12
export const SUGGESTED_DETAILS = 8

const clip = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n)
const EMPTYISH = /^(?:none|n\/?a|no|other|unknown|see remarks|tbd|-+|0)$/i
/** Where a labelled value ends in flattened page text: a separator, the end,
 *  or the next label a listing page uses ("County:", "School District:").
 *  A value with no such end in reach is not read at all: empty beats a guess. */
const LABEL_WORD = '(?:County|Zip|School|Elementary|Middle|Junior|High|Year|Lot|HOA|Parking|Garage|Heating|Cooling|MLS|Property|Home|Status|Type|Stories|Levels|Flooring|Roof|Sewer|Water|Zoning|Tax(?:es)?|Price|Bed(?:room)?s?|Bath(?:room)?s?|List(?:ed|ing)|Style|Appliances|Laundry|Fireplaces?|Pool|View|Construction|Foundation|Region|Area|Subdivision|Neighborhood|Community|Built|Source|Association|Utilities|Basement|Exterior|Interior|Features|Days|Has|Number|Total|Amenities|Services|Parcel|Date|Architectural|Senior|Fencing|Electric|Windows|Kitchen|Room|Rooms|Full|Half|Partial|Details|Location)'
const VALUE_END = String.raw`(?=\s*(?:[|;,.]|$|\s` + LABEL_WORD + String.raw`(?: [A-Za-z#/]+){0,2}\s*:))`

const TYPE_RULES: { label: string; re: RegExp }[] = [
  { label: 'Single family', re: /\bsingle[- ]?family\b|\bSFR\b|\bdetached home\b/i },
  { label: 'Condo', re: /\bcondo(?:minium)?s?\b/i },
  { label: 'Townhouse', re: /\btown\s?(?:house|home)s?\b/i },
  { label: 'Multi-family', re: /\bmulti[- ]?family\b|\bduplex\b|\btriplex\b|\bfourplex\b/i },
  { label: 'Co-op', re: /\bco-?op\b/i },
  { label: 'Manufactured home', re: /\b(?:manufactured|mobile) home\b/i },
  { label: 'Land', re: /\bvacant land\b|\blots? ?\/ ?land\b|\bland for sale\b/i },
]

/** The property type, when the listing says it. A labelled value wins
 *  ("Home type: Condo"); otherwise the first type the text names. With
 *  `labelledOnly`, only a labelled value counts: a whole page also names
 *  other homes and has menus ("Condos for sale"). */
export function typeFromText(text: string, labelledOnly = false): string {
  const labelled = /\b(?:property (?:sub ?)?type|home type|property style)\s*[:|]\s*([A-Za-z][A-Za-z \-/]{2,40})/i.exec(text)
  if (labelled) for (const r of TYPE_RULES) if (r.re.test(labelled[1]!)) return r.label
  if (labelledOnly) return ''
  let best: { label: string; at: number } | null = null
  for (const r of TYPE_RULES) {
    const m = r.re.exec(text)
    if (m && (!best || m.index < best.at)) best = { label: r.label, at: m.index }
  }
  return best?.label ?? ''
}

/** Parking, when the listing says it: "2-car garage", a labelled value, a
 *  garage or a carport. "No garage" is not a garage. With `labelledOnly`,
 *  only a labelled value counts ("Garage spaces: 2", "Parking: Driveway"). */
export function parkingFromText(text: string, labelledOnly = false): string {
  const spaces = /\bgarage spaces?\s*[:|]\s*([1-9])\b/i.exec(text)
  if (spaces) return `${spaces[1]}-car garage`
  const labelled = new RegExp(String.raw`\bparking(?: features| type)?\s*[:|]\s*([A-Za-z0-9][A-Za-z0-9 \-/&']{1,58}?)` + VALUE_END, 'i').exec(text)
  if (labelled && !EMPTYISH.test(labelled[1]!.trim())) return clip(labelled[1]!, 60)
  if (labelledOnly) return ''
  const cars = /\b([1-9])[- ]?car (?:attached |detached )?garage\b/i.exec(text)
  if (cars) return `${cars[1]}-car garage`
  const kind = /\b(attached|detached) garage\b/i.exec(text)
  if (kind) return `${kind[1]![0]!.toUpperCase()}${kind[1]!.slice(1).toLowerCase()} garage`
  const garage = /\bgarage\b/i.exec(text)
  if (garage && !/\b(?:no|without)\s+(?:a\s+)?$/i.test(text.slice(Math.max(0, garage.index - 12), garage.index))) return 'Garage'
  if (/\bcarport\b/i.test(text)) return 'Carport'
  return ''
}

const BATH = String.raw`(?:ba|baths?|bathrooms?)`
const n1 = (v: string | undefined): number | null => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null }

/** The bath count, as the listing states it (Dec 14 2026, after a live test
 *  read 3.5 and then 6 for a home listed with 5). A listing page prints the
 *  baths several ways at once ("5 baths", "3.5 Baths", "Full bathrooms: 3"),
 *  so the order matters:
 *    1. the listing's own labelled total ("Bathrooms: 5", "Total baths: 2.5")
 *    2. labelled full and half counts ("Full bathrooms: 3 · Half bathrooms: 1")
 *    3. full and half said together ("3 baths, & 2 half baths", "2 full, 1 half")
 *    4. the first plain count ("2.5 baths", "2 bath")
 *  A half bath counts as a half when only the split is known. */
export function bathsFromText(text: string): number | null {
  const t = text.replace(/\s+/g, ' ')
  const total = new RegExp(String.raw`(?<!\b(?:full|half|partial|quarter|3\/4|1\/2|1\/4)\s)\b(?:total\s+)?(?:bathrooms?|baths?)(?:\s+total)?\s*[:|]\s*([0-9]{1,2}(?:\.[0-9]{1,2})?)\b(?!\s*(?:(?:full|half|partial)\b(?!\s*(?:ba|baths?|bathrooms?)\s*[:|])|\/|,\s*[0-9]+\s*(?:half|partial)))`, 'i').exec(t)
  if (total) return n1(total[1])
  const fullL = new RegExp(String.raw`\bfull\s+${BATH}\s*[:|]\s*([0-9]{1,2})\b`, 'i').exec(t)
  const halfL = new RegExp(String.raw`\b(?:half|partial)\s+${BATH}\s*[:|]\s*([0-9]{1,2})\b`, 'i').exec(t)
  if (fullL) return (n1(fullL[1]) ?? 0) + (halfL ? (n1(halfL[1]) ?? 0) * 0.5 : 0) || null
  const pair = new RegExp(String.raw`\b([0-9]{1,2})\s*(?:full(?:\s*${BATH})?|${BATH})\b[\s,&]*(?:and\s+)?([0-9]{1,2})\s*(?:half|partial)\b`, 'i').exec(t)
  if (pair) return (n1(pair[1]) ?? 0) + (n1(pair[2]) ?? 0) * 0.5 || null
  const dec = new RegExp(String.raw`([0-9]{1,2}\.[0-9])\s*${BATH}\b`, 'i').exec(t)
  if (dec) return n1(dec[1])
  const plain = new RegExp(String.raw`\b([0-9]{1,2})\s*(?:full\s*)?${BATH}\b`, 'i').exec(t)
  return plain ? n1(plain[1]) : null
}

const PERIOD = String.raw`(mo\b|month(?:ly)?|yr\b|year(?:ly)?|annual(?:ly)?|quarter(?:ly)?|qtr\b|semi-?annual(?:ly)?)`
function per(word: string | undefined): string {
  const w = (word ?? '').toLowerCase()
  if (!w) return '/month'
  if (/^semi/.test(w)) return '/6 months'
  if (/^(?:yr|year|annual)/.test(w)) return '/year'
  if (/^(?:q)/.test(w)) return '/quarter'
  return '/month'
}

/** How many months one payment covers, from the listing's own word for it. */
function months(word: string | undefined): number {
  const p = per(word)
  return p === '/year' ? 12 : p === '/6 months' ? 6 : p === '/quarter' ? 3 : 1
}
const dollars = (s: string) => Number(s.replace(/,/g, ''))
const aMonth = (amount: number, over: number) => '$' + Math.max(1, Math.round(amount / over)).toLocaleString('en-US') + '/month'

/** The HOA dues, always per month (Dec 14 2026: agents quote HOA by the
 *  month, and the listing sites' own boxes do too). A monthly figure the
 *  listing prints wins ("$22/mo HOA", "HOA: $410/month"); a fee stated for
 *  a longer period is divided down ("$260 annually" is $22/month); a fee
 *  with no period is taken as monthly, the way listings quote it. */
export function hoaFromText(text: string): string | null {
  const t = text.replace(/\s+/g, ' ')
  const AMT = String.raw`\$\s?([0-9]{1,3}(?:,[0-9]{3})*|[0-9]{1,6})(?:\.[0-9]{2})?`
  const labelled = new RegExp(String.raw`\b(?:hoa|association)(?:\s*(?:dues|fees?))?\s*[:|]?\s*${AMT}\s*(?:\/|per\s+|a\s+|an\s+|each\s+)?\s*${PERIOD}?`, 'gi')
  let bare: string | null = null
  let longer: { amount: number; over: number } | null = null
  let m: RegExpExecArray | null
  while ((m = labelled.exec(t))) {
    if (m[2] && months(m[2]) === 1) return aMonth(dollars(m[1]!), 1)
    if (m[2] && !longer) longer = { amount: dollars(m[1]!), over: months(m[2]) }
    if (!m[2] && !bare) bare = m[1]!
  }
  const before = new RegExp(String.raw`${AMT}\s*(?:\/|per\s+|a\s+)\s*${PERIOD}\s*(?:hoa|association)\b`, 'i').exec(t)
  if (before && months(before[2]) === 1) return aMonth(dollars(before[1]!), 1)
  if (longer) return aMonth(longer.amount, longer.over)
  if (before) return aMonth(dollars(before[1]!), months(before[2]))
  return bare ? aMonth(dollars(bare), 1) : null
}

/** The lot, as the listing labels it, in acres or square feet (Dec 14 2026:
 *  "1.01 Acres Lot" was not read at all). Only a figure tied to the word
 *  "lot" counts: "Lot size: 1.01 acres", "Lot: 7,405 sqft", "0.25 acre lot",
 *  "7,405 sq ft lot". `said` is the size in the listing's own unit. */
export function lotFromText(text: string): { sqft: number; said: string } | null {
  const t = text.replace(/\s+/g, ' ')
  const NUM = String.raw`([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]+)?|[0-9]+(?:\.[0-9]+)?)`
  const UNIT = String.raw`(acres?|ac\b|sq\.?\s?ft\.?|sqft|square feet|sf\b)`
  const after = new RegExp(String.raw`\blot(?:\s*(?:size|area))?(?:\s*(?:size|area))?\s*[:|]?\s*(?:size\s*[:|]\s*)?${NUM}\s*-?\s*${UNIT}`, 'i').exec(t)
  const before = new RegExp(String.raw`${NUM}\s*-?\s*${UNIT}\s+lot\b(?!\s*(?:size|area)?\s*[:|])`, 'i').exec(t)
  const m = after && before ? (after.index <= before.index ? after : before) : after ?? before
  if (!m) return null
  const n = Number(m[1]!.replace(/,/g, ''))
  if (!Number.isFinite(n) || n <= 0) return null
  const acres = /^ac/i.test(m[2]!)
  if (acres) return n > 100000 ? null : { sqft: Math.round(n * 43560), said: `${n} ${n === 1 ? 'acre' : 'acres'}` }
  return { sqft: Math.round(n), said: `${Math.round(n).toLocaleString('en-US')} sq ft` }
}

/** The neighborhood, only when the listing labels one. */
export function neighborhoodFromText(text: string): string {
  const m = new RegExp(String.raw`\b(?:[Nn]eighborhood|[Ss]ubdivision|[Cc]ommunity)(?: [Nn]ame)?\s*[:|]\s*([A-Z0-9][A-Za-z0-9.'&\- ]{1,58}?)` + VALUE_END).exec(text)
  const v = m ? clip(m[1]!, 80) : ''
  return v && !EMPTYISH.test(v) ? v : ''
}

/** Schools and the district, only where the listing names them. */
export function schoolsFromText(text: string): string {
  const out: string[] = []
  const add = (v: string) => { const c = clip(v, 80); if (c && !EMPTYISH.test(c) && !out.some((o) => o.toLowerCase() === c.toLowerCase())) out.push(c) }
  const labelled = new RegExp(String.raw`\b[Ss]chool [Dd]istrict\s*[:|]\s*([A-Z][A-Za-z.'&\- ]{2,60}?)` + VALUE_END).exec(text)
  if (labelled) add(/district$/i.test(labelled[1]!.trim()) ? labelled[1]! : `${labelled[1]!.trim()} School District`)
  const named = /\b((?:[A-Z][A-Za-z.'&-]+ ){1,4}(?:(?:Unified|Union|City|Elementary|Joint|High|Independent|Public) )*School District)\b/.exec(text)
  if (named && !out.length) add(named[1]!)
  const isd = /\b((?:[A-Z][a-z]+ ){1,3}ISD)\b/.exec(text)
  if (isd && !out.length) add(isd[1]!)
  const each = new RegExp(String.raw`\b(Elementary|Middle|Junior High|High)(?: [Ss]chool)?\s*[:|]\s*([A-Z][A-Za-z.'&\- ]{2,50}?)` + VALUE_END, 'g')
  let m: RegExpExecArray | null
  while ((m = each.exec(text)) && out.length < 4) if (!EMPTYISH.test(m[2]!.trim())) add(`${m[1]}: ${m[2]!.trim()}`)
  return out.join(' · ').slice(0, 200)
}

/** What a video can mention. Common nouns that are also place names
 *  (garden, marble, deck) match in lower case only. */
const DETAIL_RULES: { label: string; re: RegExp; hides?: string }[] = [
  { label: 'Original hardwood floors', re: /\boriginal hardwood\b/i, hides: 'Hardwood floors' },
  { label: 'Hardwood floors', re: /\bhardwood(?: floors?| flooring)?\b/i },
  { label: 'Fireplace', re: /\bfireplaces?\b/i },
  { label: 'Chef’s kitchen', re: /\bchef['’]?s kitchen\b/i },
  { label: 'Remodeled kitchen', re: /\b(?:remodel+ed|renovated|updated|new) kitchen\b|\bkitchen (?:was |has been )?(?:remodel+ed|renovated|updated|redone)\b/i },
  { label: 'Kitchen island', re: /\b(?:kitchen|center|large|waterfall) island\b/i },
  { label: 'Quartz counters', re: /\bquartz\b/i },
  { label: 'Granite counters', re: /\bgranite\b/ },
  { label: 'Marble', re: /\bmarble\b/ },
  { label: 'Vaulted ceilings', re: /\bvaulted ceilings?\b/i },
  { label: 'High ceilings', re: /\b(?:high|soaring) ceilings?\b/i },
  { label: 'Exposed beams', re: /\b(?:exposed|wood|open) beams?\b|\bbeamed ceilings?\b/i },
  { label: 'Skylights', re: /\bskylights?\b/i },
  { label: 'Pool', re: /\b(?:swimming )?pool\b/i },
  { label: 'Hot tub', re: /\bhot tub\b|\bspa\b/ },
  { label: 'Ocean view', re: /\bocean views?\b/i },
  { label: 'Bay view', re: /\bbay views?\b/i },
  { label: 'City view', re: /\bcity(?: lights?)? views?\b/i },
  { label: 'Mountain view', re: /\bmountain views\b|\bviews? of the mountains\b/ },
  { label: 'South-facing backyard', re: /\bsouth[- ]facing (?:back)?yard\b/i },
  { label: 'Deck', re: /\bdeck\b/ },
  { label: 'Patio', re: /\bpatio\b/i },
  { label: 'Heritage oak', re: /\bheritage oaks?\b/i },
  { label: 'Fruit trees', re: /\bfruit trees?\b/i },
  { label: 'Garden', re: /\bgardens?\b/ },
  { label: 'Solar', re: /\bsolar\b/i },
  { label: 'EV charger', re: /\b(?:EV|electric (?:car|vehicle)) charg(?:er|ing)\b/i },
  { label: 'Outdoor kitchen', re: /\b(?:outdoor|outside) kitchen\b/i },
  { label: 'Outdoor shower', re: /\b(?:outdoor|outside) showers?\b/i },
  { label: 'Single level', re: /\bsingle[- ](?:level|story)\b|\bone[- ]story\b/i },
  { label: 'Wine fridge', re: /\bwine (?:refrigerator|fridge|cooler)\b/i },
  { label: 'ADU', re: /\bADU\b|\baccessory dwelling\b|\bguest (?:house|cottage)\b|\bin-?law (?:unit|suite)\b/ },
  { label: 'Home office', re: /\bhome office\b|\boffice nook\b/i },
  { label: 'Wine cellar', re: /\bwine (?:cellar|room)\b/i },
  { label: 'Primary suite', re: /\b(?:primary|master) suite\b/i },
  { label: 'Walk-in closet', re: /\bwalk[- ]?in closets?\b/i },
  { label: 'Air conditioning', re: /\bcentral (?:air|a\/c|ac)\b|\bair conditioning\b/i },
  { label: 'Basement', re: /\b(?:finished )?basement\b/i },
  { label: 'Corner lot', re: /\bcorner lot\b/i },
  { label: 'Cul-de-sac', re: /\bcul[- ]de[- ]sac\b/i },
  { label: 'New roof', re: /\bnew roof\b/i },
  { label: 'Stainless appliances', re: /\bstainless(?: steel)? appliances?\b/i },
]

export type Detail = { label: string; /** the listing's own words that back it */ evidence: string }

/** A feature the listing rules out is not a feature: "no pool", "Pool: None". */
function ruledOut(text: string, at: number, len: number): boolean {
  if (/\b(?:no|not|without|lacks?)\s+(?:a\s+|an\s+)?$/i.test(text.slice(Math.max(0, at - 14), at))) return true
  return /^\s*[:|]\s*(?:no\b|none\b|0\b|n\/a)/i.test(text.slice(at + len, at + len + 12))
}

/** The chips offered on "Your videos can mention": in the order the listing
 *  mentions them, each backed by the listing's own words. */
export function detailsFromText(text: string, max = SUGGESTED_DETAILS): Detail[] {
  const found: (Detail & { at: number; hides?: string })[] = []
  for (const r of DETAIL_RULES) {
    const re = new RegExp(r.re.source, r.re.flags.includes('g') ? r.re.flags : r.re.flags + 'g')
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      if (!ruledOut(text, m.index, m[0].length)) { found.push({ label: r.label, evidence: m[0], at: m.index, hides: r.hides }); break }
    }
  }
  const hidden = new Set(found.map((f) => f.hides).filter(Boolean))
  return found.filter((f) => !hidden.has(f.label)).sort((a, b) => a.at - b.at).slice(0, max).map(({ label, evidence }) => ({ label, evidence }))
}

const sqft = (n: number | null | undefined) => (n ? `${Math.round(n).toLocaleString('en-US')} sq ft` : '')

/** The sheet as read: what the reader found, plus type, parking,
 *  neighborhood and schools.
 *  `own` is the listing's own words (its description, or the text the agent
 *  pasted). `page` is the rest of the page the link opened: it also names
 *  other homes and has menus, so only its labelled values are read. */
export function factsFromListing(l: Listing, page = '', own = l.description): Facts {
  const words = `${own} ${page}`
  return {
    address: clip(l.address ?? '', 160),
    price: clip(l.price ?? '', 24),
    beds: l.beds ? String(l.beds) : '',
    baths: l.baths ? String(l.baths) : '',
    home: sqft(l.sqft),
    // in the listing's own unit when it labels the lot ("1.01 acres"), else square feet
    lot: lotFromText(words)?.said || sqft(l.lot_sqft),
    year: l.year_built ? String(l.year_built) : '',
    type: typeFromText(words, true) || typeFromText(own),
    hoa: clip(l.hoa ?? '', 30),
    parking: parkingFromText(words, true) || parkingFromText(own),
    city: clip(l.city ?? '', 80),
    neighborhood: neighborhoodFromText(words),
    schools: clip(l.schools ?? '', 200) || schoolsFromText(words),
    open_house: clip((l.open_houses ?? []).join('; '), 160),
  }
}

/** Which status the screen starts on, and whether there is anything to film.
 *  A listing its own page marks pending or sold has nothing to film. The
 *  price words are looked for only in the listing's status and description,
 *  never in a page's price history. */
export function statusFromListing(l: Pick<Listing, 'status' | 'open_houses' | 'description'>): { status: SaleStatus; filmable: boolean } {
  const s = (l.status ?? '').toLowerCase()
  const filmable = !/pending|contingent|under contract|sold|off market|closed/.test(s)
  const near = `${l.status ?? ''} ${(l.description ?? '').slice(0, 600)}`
  if (/\bprice (?:cut|drop(?:ped)?|reduc(?:ed|tion)|improve(?:d|ment)|adjust(?:ed|ment))\b|\bnew price\b|\bjust reduced\b/i.test(near)) return { status: 'price', filmable }
  if ((l.open_houses ?? []).length) return { status: 'open', filmable }
  return { status: 'listed', filmable }
}

/** A link the server may fetch: http or https, a real site name, never an
 *  address inside a network. Returns the cleaned link or null. */
export function safeListingUrl(raw: string): string | null {
  const t = raw.trim()
  if (!t || /\s/.test(t)) return null
  let u: URL
  try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`) } catch { return null }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  if (u.username || u.password) return null
  const h = u.hostname.toLowerCase()
  if (!h.includes('.') || h.endsWith('.')) return null
  if (/^[0-9.]+$/.test(h) || h.includes(':') || h.startsWith('[')) return null
  if (/(?:^|\.)(?:localhost|local|internal|lan|home|corp|intranet|test|invalid|example)$/.test(h)) return null
  return u.toString().slice(0, 2000)
}

/** Chips as the agent left them: trimmed, short, no repeats, a handful. */
export function cleanChips(list: readonly unknown[], max: number, each = CHIP_MAX): string[] {
  const out: string[] = []
  for (const v of list) {
    if (typeof v !== 'string') continue
    const c = clip(v, each)
    if (c && !out.some((o) => o.toLowerCase() === c.toLowerCase())) out.push(c)
    if (out.length >= max) break
  }
  return out
}

/** The sheet as the agent left it: every field text, trimmed to its length. */
export function cleanFacts(input: Partial<Record<string, unknown>>): Facts {
  const out = { ...EMPTY_FACTS }
  for (const f of FACT_FIELDS) {
    const v = input[f.key]
    out[f.key] = typeof v === 'string' ? clip(v, f.max) : ''
  }
  return out
}
