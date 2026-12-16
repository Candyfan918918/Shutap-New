// Listing reader: the daily accuracy check (Dec 14 2026).
//
// Candy asked how the reader stays accurate after today. Each morning the
// site finds a few homes for sale in Menlo Park and Woodside on its own
// (nobody feeds it links), reads them the way an agent's link is read, and
// compares every box it can against a second place the listing site prints
// the same fact: the card on the town's results page. It also tries the
// by-address route used when Redfin and others refuse, and looks at how real
// agents' reads went in the last day. Anything off emails the founder.
//
// This file is the pure part (no network), so it is tested with the real
// shape of Zillow's results page.
import type { Facts } from '../video/facts'

/** Zillow results pages the check picks homes from. */
export const TOWNS = ['menlo-park-ca', 'woodside-ca'] as const
export const townUrl = (town: string) => `https://www.zillow.com/${town}/`
/** Used only when no results page can be read and no earlier run left a link. */
export const SEED_LINKS = ['https://www.zillow.com/homedetails/120-Summerhill-Ln-Woodside-CA-94062/15590802_zpid/']
export const HOMES_A_DAY = 2

/** One home as the town's results page shows it on its card. */
export type Card = { url: string; street: string; city: string; state: string; zip: string; price: number; beds: number | null; baths: number | null; sqft: number | null }

const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** The homes for sale on a Zillow results page, from the page's own data.
 *  Builder floor plans, homes with a hidden address and anything without a
 *  price or a street number are left out: an agent would not paste those. */
export function cardsFromSearch(html: string): Card[] {
  const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i.exec(html)
  if (!m) return []
  let data: unknown
  try { data = JSON.parse(m[1]!) } catch { return [] }
  const out: Card[] = []
  const seen = new Set<string>()
  const walk = (o: unknown, depth: number) => {
    if (!o || depth > 12 || out.length >= 60) return
    if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return }
    if (typeof o !== 'object') return
    const r = o as Record<string, unknown>
    const url = s(r.detailUrl)
    if (r.zpid && /\/homedetails\/[^/]+\/\d+_zpid\/?$/.test(url)) {
      const full = url.startsWith('http') ? url : 'https://www.zillow.com' + url
      const price = n(r.unformattedPrice)
      const street = s(r.addressStreet)
      const plan = /plan/i.test(s(r.marketingStatusSimplifiedCd)) || r.isPaidBuilderNewConstruction === true || !!s(r.builderName)
      if (s(r.statusType) === 'FOR_SALE' && price && /^\d/.test(street) && r.isUndisclosedAddress !== true && !plan && !seen.has(full)) {
        seen.add(full)
        out.push({ url: full, street, city: s(r.addressCity), state: s(r.addressState), zip: s(r.addressZipcode), price, beds: n(r.beds), baths: n(r.baths), sqft: n(r.area) })
      }
      return
    }
    for (const k in r) walk(r[k], depth + 1)
  }
  walk(data, 0)
  return out
}

/** Which homes to read today: a different pair each day, so over a few weeks
 *  the check covers many listings instead of the same two. */
export function pickForDay<T>(items: T[], day: number, count = HOMES_A_DAY): T[] {
  if (items.length <= count) return items.slice()
  const start = ((day * count) % items.length + items.length) % items.length
  return Array.from({ length: count }, (_, i) => items[(start + i) % items.length]!)
}

const digits = (v: string) => v.replace(/[^\d.]/g, '')
const firstTwo = (v: string) => v.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ')

/** The boxes every for-sale home must come back with. */
export const REQUIRED: (keyof Facts)[] = ['address', 'price', 'beds', 'baths', 'home', 'type', 'city']
/** boxes a land listing leaves blank because there is nothing to fill */
export const NOT_ON_LAND: (keyof Facts)[] = ['beds', 'baths', 'home']

/** What is wrong with a sheet, in plain words; empty when nothing is.
 *  `card` is the same home's card from the results page, when there is one:
 *  a second, separate place the site prints the address, price, beds, baths
 *  and home size. */
export function sheetProblems(facts: Facts, card: Card | null): string[] {
  const out: string[] = []
  // Dec 16 2026: a lot for sale has no bedrooms, bathrooms or house, so
  // those boxes are rightly blank (0 Misty Ridge Rd: 17.67 acres of land).
  const land = /\b(land|lot|acreage)\b/i.test(facts.type ?? '')
  for (const k of REQUIRED) if (!facts[k] && !(land && NOT_ON_LAND.includes(k))) out.push(`${k} is blank`)
  if (!card) return out
  if (facts.address && firstTwo(facts.address) !== firstTwo(card.street)) out.push(`address reads "${facts.address}", the site shows "${card.street}"`)
  if (facts.price && Number(digits(facts.price)) !== card.price) out.push(`price reads ${facts.price}, the site shows $${card.price.toLocaleString('en-US')}`)
  if (facts.beds && card.beds && Number(facts.beds) !== card.beds) out.push(`beds reads ${facts.beds}, the site shows ${card.beds}`)
  if (facts.baths && card.baths && Number(facts.baths) !== card.baths) out.push(`baths reads ${facts.baths}, the site shows ${card.baths}`)
  if (facts.home && card.sqft && Number(digits(facts.home)) !== card.sqft) out.push(`home size reads ${facts.home}, the site shows ${card.sqft.toLocaleString('en-US')} sq ft`)
  if (facts.city && card.city && facts.city.toLowerCase() !== card.city.toLowerCase()) out.push(`city reads "${facts.city}", the site shows "${card.city}"`)
  return out
}

/** How real agents' link reads went, from the read events' own properties. */
export type ReadEvent = { via?: string; found?: boolean; reason?: string; ai?: boolean; ai_why?: string; host?: string; sample?: boolean }
export type RealReads = { links: number; found: number; blocked: number; ai_asked: number; ai_answered: number; problems: string[] }
export const ENOUGH_READS = 5

/** A day of real reads. It only speaks up with enough reads to mean
 *  something: under five, one unlucky link would look like an outage. */
export function realReads(events: ReadEvent[]): RealReads {
  const links = events.filter((e) => e.via === 'link' && !e.sample)
  const found = links.filter((e) => e.found)
  const blocked = links.filter((e) => !e.found && e.reason === 'blocked')
  const asked = events.filter((e) => e.found && !e.sample && e.ai_why !== 'allowance' && typeof e.ai === 'boolean')
  const answered = asked.filter((e) => e.ai)
  const problems: string[] = []
  if (links.length >= ENOUGH_READS && found.length / links.length < 0.5) problems.push(`only ${found.length} of ${links.length} listing links were read in the last day (${blocked.length} refused by the listing site)`)
  if (asked.length >= ENOUGH_READS && answered.length / asked.length < 0.5) problems.push(`the AI reader answered only ${answered.length} of ${asked.length} reads in the last day`)
  return { links: links.length, found: found.length, blocked: blocked.length, ai_asked: asked.length, ai_answered: answered.length, problems }
}

/** Which boxes agents change after a link is read. An agent who changes a
 *  box is saying the reader got it wrong (or left it blank), so a box that
 *  is changed often is where the reader is weakest. Only the box's name and
 *  the site are counted, never what was typed. The open-house time is left
 *  out: agents add that themselves. */
export type EditEvent = { field?: string; source?: string; host?: string | null }
export type Corrections = { sheets: number; by_box: Record<string, number>; problems: string[] }
export const EDITED_TOO_OFTEN = 0.4

export function corrections(sheets: number, edits: EditEvent[]): Corrections {
  const by_box: Record<string, number> = {}
  for (const e of edits) if (e.source === 'link' && e.field && e.field !== 'open_house') by_box[e.field] = (by_box[e.field] ?? 0) + 1
  const problems: string[] = []
  if (sheets >= ENOUGH_READS) for (const [box, count] of Object.entries(by_box).sort((a, b) => b[1] - a[1])) if (count / sheets >= EDITED_TOO_OFTEN) problems.push(`agents changed the ${box} box on ${Math.min(count, sheets)} of ${sheets} listings read from a link in the last week`)
  return { sheets, by_box, problems }
}
