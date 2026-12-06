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
const LABEL_WORD = '(?:County|Zip|School|Elementary|Middle|Junior|High|Year|Lot|HOA|Parking|Garage|Heating|Cooling|MLS|Property|Home|Status|Type|Stories|Levels|Flooring|Roof|Sewer|Water|Zoning|Tax(?:es)?|Price|Bed(?:room)?s?|Bath(?:room)?s?|List(?:ed|ing)|Style|Appliances|Laundry|Fireplaces?|Pool|View|Construction|Foundation|Region|Area|Subdivision|Neighborhood|Community|Built|Source|Association|Utilities|Basement|Exterior|Interior|Features|Days)'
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
  { label: 'EV charger', re: /\bEV charg(?:er|ing)\b/i },
  { label: 'ADU', re: /\bADU\b|\baccessory dwelling\b|\bguest (?:house|cottage)\b|\bin-?law (?:unit|suite)\b/ },
  { label: 'Home office', re: /\bhome office\b|\boffice nook\b/i },
  { label: 'Wine cellar', re: /\bwine (?:cellar|room)\b/i },
  { label: 'Primary suite', re: /\b(?:primary|master) suite\b/i },
  { label: 'Walk-in closet', re: /\bwalk-?in closets?\b/i },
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
    lot: sqft(l.lot_sqft),
    year: l.year_built ? String(l.year_built) : '',
    type: typeFromText(words, true) || typeFromText(own),
    hoa: clip(l.hoa ?? '', 30),
    parking: parkingFromText(words, true) || parkingFromText(own),
    city: clip(l.city ?? '', 80),
    neighborhood: neighborhoodFromText(words),
    schools: schoolsFromText(words),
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
