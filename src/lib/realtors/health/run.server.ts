// Listing reader: the daily accuracy check, the part that touches the
// network and the database. See check.ts for what it checks and why.
//
// It reads real, public listings only. No agent's link or text passes here.
import { HOMES_A_DAY, SEED_LINKS, TOWNS, cardsFromSearch, corrections, pickForDay, realReads, sheetProblems, townUrl, type Card, type EditEvent, type ReadEvent } from './check'

export type HomeResult = { url: string; found_by: 'search' | 'earlier' | 'seed'; ok: boolean; problems: string[]; how?: string; ai?: boolean; ai_model?: string; ai_ms?: number; ai_dropped?: string[]; facts?: Record<string, string>; details?: number }
export type HealthRun = { ok: boolean; ms: number; problems: string[]; detail: Record<string, unknown> }

const dayNumber = () => Math.floor(Date.now() / 86_400_000)

export async function runListingHealth(db: any): Promise<HealthRun> {
  const t0 = Date.now()
  const { fetchPage, readListingUrl, readFromZillowByAddress } = await import('../read.server')
  const { factsFromListing, detailsFromText } = await import('../video/facts')
  const { aiReadSheet } = await import('../video/ai-read.server')
  const problems: string[] = []
  const detail: Record<string, unknown> = {}

  // 1. Today's homes: for sale in Menlo Park and Woodside, from the towns' own results pages
  const day = dayNumber()
  const towns = [...TOWNS.slice(day % TOWNS.length), ...TOWNS.slice(0, day % TOWNS.length)]
  const pages = await Promise.all(towns.map((t) => fetchPage(townUrl(t))))
  const perTown = pages.map((p) => (p ? cardsFromSearch(p.html) : []))
  detail.search = Object.fromEntries(towns.map((t, i) => [t, pages[i] ? perTown[i]!.length : 'not readable']))
  // one home from each town when both answer, else two from the one that did
  const picked: Card[] = []
  for (const cards of perTown) picked.push(...pickForDay(cards, day, 1))
  if (picked.length < HOMES_A_DAY) for (const cards of perTown) for (const c of pickForDay(cards, day + 1, HOMES_A_DAY)) if (picked.length < HOMES_A_DAY && !picked.some((x) => x.url === c.url)) picked.push(c)
  let homes: { url: string; card: Card | null; found_by: HomeResult['found_by'] }[] = picked.slice(0, HOMES_A_DAY).map((c) => ({ url: c.url, card: c, found_by: 'search' as const }))
  if (!homes.length) {
    // the results pages did not answer: homes an earlier run read, else the fixed one
    const { data: earlier } = await db.from('listing_health').select('detail').eq('ok', true).order('created_at', { ascending: false }).limit(10)
    const links = [...new Set(((earlier ?? []) as any[]).flatMap((r) => (Array.isArray(r.detail?.homes) ? r.detail.homes : []).map((h: any) => String(h?.url ?? ''))).filter((u) => /^https:\/\/www\.zillow\.com\/homedetails\//.test(u)))]
    homes = links.length ? pickForDay(links, day).map((url) => ({ url, card: null, found_by: 'earlier' as const })) : SEED_LINKS.slice(0, HOMES_A_DAY).map((url) => ({ url, card: null, found_by: 'seed' as const }))
  }

  // 2. Read each home the way an agent's link is read, and compare
  const results: HomeResult[] = await Promise.all(homes.map(async (h): Promise<HomeResult> => {
    const out: HomeResult = { url: h.url, found_by: h.found_by, ok: false, problems: [] }
    try {
      const r = await readListingUrl(h.url)
      if (!r.ok) { out.problems.push(`the link was not read (${r.reason})`); return out }
      out.how = r.how
      if (r.how !== 'data') out.problems.push(`the site's own record was not found on the page (read as "${r.how}")`)
      const own = r.listing.description
      const ruled = factsFromListing(r.listing, r.how === 'text' ? '' : r.text ?? '', own)
      const ruledDetails = detailsFromText(own).map((d) => d.label)
      const a = await aiReadSheet({ record: r.record ?? '', page: [own, r.text ?? ''].join('\n'), own, fallback: ruled, fallbackDetails: ruledDetails })
      out.ai = a.ai; out.ai_model = a.model; out.ai_ms = a.ms; out.ai_dropped = a.dropped.slice(0, 6)
      if (!a.ai) out.problems.push(`the AI reader did not answer (${a.error ?? 'no answer'})`)
      if (a.dropped.length) out.problems.push(`the AI reader's answer failed the check on: ${a.dropped.slice(0, 4).join('; ')}`)
      out.facts = Object.fromEntries(Object.entries(a.facts).filter(([, v]) => v)) as Record<string, string>
      out.details = a.details.length
      out.problems.push(...sheetProblems(a.facts, h.card))
    } catch (e) {
      out.problems.push(`the read threw: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`)
    }
    out.ok = !out.problems.length
    return out
  }))
  detail.homes = results
  for (const r of results) for (const p of r.problems) problems.push(`${r.url.replace(/^https:\/\/www\.zillow\.com\/homedetails\//, '').replace(/\/\d+_zpid\/?$/, '')}: ${p}`)

  // 3. The route used when Redfin, Realtor.com or Trulia refuses: the same home, found on Zillow by its address
  const first = homes.find((h) => h.card)?.card
  if (first) {
    const z = await readFromZillowByAddress({ street: first.street, city: first.city, state: first.state, zip: first.zip }).catch(() => null)
    const price = z ? Number(String(z.listing.price ?? '').replace(/[^\d]/g, '')) : 0
    detail.by_address = z ? { ok: price === first.price, address: z.listing.address, price: z.listing.price } : { ok: false }
    if (!z) problems.push(`finding a home on Zillow by its address did not work (${first.street}); this is the route for Redfin, Realtor.com and Trulia links`)
    else if (price !== first.price) problems.push(`found by address, ${first.street} reads ${z.listing.price}, the site shows $${first.price.toLocaleString('en-US')}`)
  } else detail.by_address = 'not tried: no results page was readable'

  // 4. How real agents' reads went in the last day
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: rows } = await db.from('events').select('properties').eq('name', 'realtor_listing_read').gte('ts', since).limit(2000)
    const real = realReads(((rows ?? []) as any[]).map((r) => (r.properties ?? {}) as ReadEvent))
    detail.real_reads = real
    problems.push(...real.problems)
  } catch (e) {
    detail.real_reads = `not counted: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`
  }

  // 5. Which boxes agents changed after a link was read, over the last week
  try {
    const week = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const [{ data: reads }, { data: edits }] = await Promise.all([
      db.from('events').select('properties').eq('name', 'realtor_listing_read').gte('ts', week).limit(5000),
      db.from('events').select('properties').eq('name', 'rv_fact_edit').gte('ts', week).limit(5000),
    ])
    const sheets = ((reads ?? []) as any[]).filter((r) => r.properties?.via === 'link' && r.properties?.found && !r.properties?.sample).length
    const fixed = corrections(sheets, ((edits ?? []) as any[]).map((r) => (r.properties ?? {}) as EditEvent))
    detail.corrections = fixed
    problems.push(...fixed.problems)
  } catch (e) {
    detail.corrections = `not counted: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`
  }

  return { ok: !problems.length, ms: Date.now() - t0, problems, detail }
}
