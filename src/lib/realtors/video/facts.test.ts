import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Listing } from '../listing'
import { EMPTY_FACTS, FACT_KEYS, cleanChips, cleanFacts, detailsFromText, factsFromListing, neighborhoodFromText, parkingFromText, safeListingUrl, schoolsFromText, statusFromListing, typeFromText } from './facts'

// An invented listing, never a real one.
const TEXT = 'Welcome to 412 Alder Lane. This single-family home has original hardwood floors, a remodeled kitchen with quartz counters and a kitchen island, and a fireplace in the living room. South-facing backyard with a heritage oak. No pool. 2-car garage. Property type: Single Family Residence | Neighborhood: The Willows | School district: Menlo Park City | Elementary: Laurel | High: Menlo-Atherton | Pool: None'

const LISTING: Listing = {
  source: 'pasted', url: null, address: '412 Alder Lane', city: 'Menlo Park, CA', price: '$2,150,000', beds: 3, baths: 2, sqft: 1640, year_built: 1952,
  hoa: null, taxes: null, lot_sqft: 6200, mls: null, status: 'Active', open_houses: [], description: TEXT, photos: [], note: '',
}

test('the sheet has fourteen fields, address first', () => {
  assert.equal(FACT_KEYS.length, 14)
  assert.equal(FACT_KEYS[0], 'address')
  assert.deepEqual(Object.keys(EMPTY_FACTS), [...FACT_KEYS])
})

test('the sheet is filled from what the reader found and the listing’s own words', () => {
  const f = factsFromListing(LISTING)
  assert.equal(f.address, '412 Alder Lane')
  assert.equal(f.price, '$2,150,000')
  assert.equal(f.beds, '3')
  assert.equal(f.baths, '2')
  assert.equal(f.home, '1,640 sq ft')
  assert.equal(f.lot, '6,200 sq ft')
  assert.equal(f.year, '1952')
  assert.equal(f.type, 'Single family')
  assert.equal(f.parking, '2-car garage')
  assert.equal(f.city, 'Menlo Park, CA')
  assert.equal(f.neighborhood, 'The Willows')
  assert.equal(f.schools, 'Menlo Park City School District · Elementary: Laurel · High: Menlo-Atherton')
  assert.equal(f.hoa, '')
  assert.equal(f.open_house, '')
})

test('a fact the listing does not state stays empty', () => {
  const bare = factsFromListing({ ...LISTING, sqft: null, lot_sqft: null, year_built: null, beds: null, baths: null, price: null, city: null, description: 'A lovely home near everything.' })
  assert.equal(bare.home, '')
  assert.equal(bare.lot, '')
  assert.equal(bare.year, '')
  assert.equal(bare.beds, '')
  assert.equal(bare.type, '')
  assert.equal(bare.parking, '')
  assert.equal(bare.neighborhood, '')
  assert.equal(bare.schools, '')
})

test('type: a labelled value wins; otherwise the first type named', () => {
  assert.equal(typeFromText('Great condo alternative. Home type: Townhouse | Year built: 1999'), 'Townhouse')
  assert.equal(typeFromText('Top-floor condo with a view'), 'Condo')
  assert.equal(typeFromText('A duplex near the park'), 'Multi-family')
  assert.equal(typeFromText('Three bedrooms and a yard'), '')
  assert.equal(typeFromText('Top-floor condo with a view', true), '')
  assert.equal(typeFromText('Home type: Condo', true), 'Condo')
})

test('parking: car count, a labelled value, a garage; never "no garage"', () => {
  assert.equal(parkingFromText('with a 2 car attached garage'), '2-car garage')
  assert.equal(parkingFromText('Garage spaces: 3'), '3-car garage')
  assert.equal(parkingFromText('Garage spaces: 3', true), '3-car garage')
  assert.equal(parkingFromText('with a 2 car attached garage', true), '')
  assert.equal(parkingFromText('Parking: Driveway, On Street | Heating: Central', true), 'Driveway')
  assert.equal(parkingFromText('Parking: Driveway, On Street | Heating: Central'), 'Driveway')
  assert.equal(parkingFromText('Detached garage out back'), 'Detached garage')
  assert.equal(parkingFromText('No garage, street parking only'), '')
  assert.equal(parkingFromText('Parking: None | Lot: 5,000'), '')
  assert.equal(parkingFromText('covered carport'), 'Carport')
})

test('neighborhood and schools only where the listing names them', () => {
  assert.equal(neighborhoodFromText('Subdivision: Oak Knoll | County: San Mateo'), 'Oak Knoll')
  assert.equal(neighborhoodFromText('Neighborhood: None'), '')
  assert.equal(neighborhoodFromText('a quiet neighborhood near great schools'), '')
  assert.equal(schoolsFromText('near great schools and parks'), '')
  // page text with the tags stripped has no separators: a value ends at the next label
  const flat = 'Neighborhood: The Willows School District: Menlo Park City Elementary: Laurel High: Menlo-Atherton Pool: None'
  assert.equal(neighborhoodFromText(flat), 'The Willows')
  assert.equal(schoolsFromText(flat), 'Menlo Park City School District · Elementary: Laurel · High: Menlo-Atherton')
  assert.equal(neighborhoodFromText('Subdivision: Oak Knoll County: San Mateo'), 'Oak Knoll')
  // no end in reach: not read
  assert.equal(neighborhoodFromText('Neighborhood: Somewhere that runs on and on with no end in sight for a very long while indeed'), '')
  assert.equal(schoolsFromText('Located in the Palo Alto Unified School District.'), 'Palo Alto Unified School District')
  assert.equal(schoolsFromText('Zoned for Round Rock ISD'), 'Round Rock ISD')
})

test('details: only what the listing’s words back, in the order it mentions them', () => {
  const d = detailsFromText(TEXT)
  assert.deepEqual(d.map((x) => x.label), ['Original hardwood floors', 'Remodeled kitchen', 'Quartz counters', 'Kitchen island', 'Fireplace', 'South-facing backyard', 'Heritage oak'])
  for (const x of d) assert.ok(TEXT.toLowerCase().includes(x.evidence.toLowerCase()), x.label)
})

test('details: a feature the listing rules out is not offered', () => {
  const labels = detailsFromText('No pool. Fireplace: None. Not a corner lot. Solar: Yes. Deck: 0').map((x) => x.label)
  assert.deepEqual(labels, ['Solar'])
  // ruled out once, stated later: the later mention counts
  assert.deepEqual(detailsFromText('No pool at the house, but the community pool is two blocks away').map((x) => x.label), ['Pool'])
})

test('details: place names are not features, and there are at most eight', () => {
  assert.deepEqual(detailsFromText('On Marble Street in Garden Grove, near Deck Road and the Day Spa').map((x) => x.label), [])
  const many = 'hardwood floors, fireplace, quartz, skylights, pool, patio, solar, home office, wine cellar, basement, new roof, corner lot'
  assert.equal(detailsFromText(many).length, 8)
  assert.equal(detailsFromText(many, 3).length, 3)
})

test('status: just listed unless the listing says otherwise; pending and sold have nothing to film', () => {
  assert.deepEqual(statusFromListing({ status: 'Active', open_houses: [], description: 'A home.' }), { status: 'listed', filmable: true })
  assert.deepEqual(statusFromListing({ status: 'For sale', open_houses: ['Sat 1-4pm'], description: 'A home.' }), { status: 'open', filmable: true })
  assert.deepEqual(statusFromListing({ status: 'Active', open_houses: ['Sat 1-4pm'], description: 'Price reduced! A home.' }), { status: 'price', filmable: true })
  assert.equal(statusFromListing({ status: 'Pending', open_houses: [], description: '' }).filmable, false)
  assert.equal(statusFromListing({ status: 'Sold', open_houses: [], description: '' }).filmable, false)
  assert.equal(statusFromListing({ status: null, open_houses: [], description: '' }).status, 'listed')
})

test('a link the server may fetch: a real site, nothing inside a network', () => {
  assert.equal(safeListingUrl('https://www.zillow.com/homedetails/1_zpid/'), 'https://www.zillow.com/homedetails/1_zpid/')
  assert.equal(safeListingUrl('redfin.com/CA/home/1'), 'https://redfin.com/CA/home/1')
  for (const bad of ['', 'not a link', 'ftp://example.org/x', 'http://localhost:3000', 'http://127.0.0.1/x', 'http://10.0.0.5/', 'http://[::1]/', 'http://169.254.169.254/latest', 'https://user:pw@zillow.com/', 'http://printer.local/', 'http://intranet/', 'javascript:alert(1)', 'file:///etc/passwd']) {
    assert.equal(safeListingUrl(bad), null, bad)
  }
})

test('chips and the sheet are cleaned as the agent left them', () => {
  assert.deepEqual(cleanChips(['  Pool ', 'pool', '', 7, 'x'.repeat(60), 'Deck'], 3), ['Pool', 'x'.repeat(40), 'Deck'])
  const f = cleanFacts({ address: '  412   Alder Lane ', beds: 3, price: '$1', nope: 'x', year: '1952 and a very long story' })
  assert.equal(f.address, '412 Alder Lane')
  assert.equal(f.beds, '')
  assert.equal(f.price, '$1')
  assert.equal(f.year, '1952 and')
  assert.equal('nope' in f, false)
})

test('the rest of a fetched page gives labelled values only: other homes and menus are not this listing', () => {
  const own = 'A bright home with a remodeled kitchen and a fireplace.'
  const page = 'Condos for sale · Townhomes for rent · Nearby: 3 bed with pool and 3-car garage · Home type: Single Family | Garage spaces: 2 | Subdivision: Oak Knoll | School district: Menlo Park City'
  const f = factsFromListing({ ...LISTING, description: own }, page)
  assert.equal(f.type, 'Single family')
  assert.equal(f.parking, '2-car garage')
  assert.equal(f.neighborhood, 'Oak Knoll')
  assert.equal(f.schools, 'Menlo Park City School District')
  // nothing labelled on the page: only the listing's own words count
  const g = factsFromListing({ ...LISTING, description: own }, 'Condos for sale · Nearby: 3 bed with pool and 3-car garage')
  assert.equal(g.type, '')
  assert.equal(g.parking, '')
  assert.deepEqual(detailsFromText(own).map((d) => d.label), ['Remodeled kitchen', 'Fireplace'])
})

test('pasted text reads straight into the sheet', async () => {
  const { readListingText } = await import('../read.server')
  const r = readListingText(`412 Alder Lane, Menlo Park, CA 94025. $2,150,000. 3 beds, 2 baths, 1,640 sqft. Built in 1952. ${TEXT}`)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const f = factsFromListing(r.listing, '', r.text)
  assert.equal(f.price, '$2,150,000')
  assert.equal(f.beds, '3')
  assert.equal(f.baths, '2')
  assert.equal(f.type, 'Single family')
  assert.equal(f.parking, '2-car garage')
  assert.equal(f.neighborhood, 'The Willows')
  assert.ok(f.address.includes('412 Alder Lane'), f.address)
  assert.ok(detailsFromText(r.text ?? '').length >= 5)
})
