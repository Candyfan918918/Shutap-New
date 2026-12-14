// The listing reader, checked against a real listing (Dec 14 2026): 120
// Summerhill Ln, Woodside, as Zillow printed it that day. A live test read
// the HOA as $260 a month (it is $260 a year), left the lot blank (1.01
// acres) and read the baths as 3.5 and then 6 (the listing says 5).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { factsFromText, fromZillowData, readListingText } from './read.server'
import { bathsFromText, detailsFromText, factsFromListing, hoaFromText, lotFromText } from './video/facts'
import type { Listing } from './listing'

const DESCRIPTION = "This single level beautiful 4 bedroom, 3 baths, & 2 half baths, a 5 car garage, and an inviting pool is located in the desirable Woodside Hills. This designer home and finishes by Bekom Design. Shaker style kitchen cabinets, custom vanities & Thermadore appliances with a wine refrigerator. Master bedroom has built-in walk in closets. Exterior Hinckley lighting & Anderson's 400 series windows. Hansgrohe & Kraus plumbing fixtures. Outside kitchen, outside showers, and pool. Electric car charging station."

// the page's text in the order Zillow prints it
const ZILLOW_PAGE = `Buy Rent Sell Get a mortgage Find an agent For sale See all 22 photos $6,500,000 120 Summerhill Ln, Woodside, CA 94062 4 beds 5 baths 3,995 sqft Est. : $45,808/mo Get pre-qualified Residential, Single Family Residence Built in 1950 1.01 Acres Lot $6,239,600 Zestimate® $1,627/sqft $22/mo HOA What's special ELECTRIC CAR CHARGING STATION INVITING POOL SINGLE LEVEL OUTSIDE KITCHEN OUTSIDE SHOWERS ${DESCRIPTION} Hide 41 days on Zillow 1,710 views 82 saves Source: Bay East AOR,MLS#: 41152938 Facts & features Interior Bedrooms & bathrooms Bedrooms: 4 Bathrooms: 5 Full bathrooms: 3 Partial bathrooms: 2 Rooms Room types: 4 Bedrooms, 3.5 Baths, Main Entry, Family Room, Office, Dining Room, Eat-In Kitchen, Kitchen, Laundry, Living Room Kitchen Features: Counter - Solid Surface, Dishwasher, Eat-in Kitchen, Kitchen Island Heating Forced Air Cooling Central Air Flooring: Wood Number of fireplaces: 2 Fireplace features: Living Room, Master Bedroom Interior area Total structure area: 3,995 Total interior livable area: 3,995 sqft Property Parking Total spaces: 5 Parking features: Attached, Detached, Garage Door Opener Garage spaces: 5 Features Levels: One Stories: 1 Has private pool: Yes Pool features: In Ground, Pool Cover, Outdoor Pool Lot Size: 1.01 Acres Features: Level, Back Yard, Front Yard, Side Yard Details Parcel number: 069043020 Construction Type & style Home type: SingleFamily Architectural style: Custom Property subtype: Residential, Single Family Residence Materials Stucco Roof: Metal Year built: 1950 Community & HOA Community Subdivision: Woodside Hills HOA Has HOA: Yes Amenities included: Other Services included: Other HOA fee: $260 annually HOA name: NOT LISTED Location Region: Woodside Financial & listing details Price per square foot: $1,627/sqft Tax assessed value: $6,420,730 Date on market: 11/3/2026`

const base: Listing = { source: 'zillow.com', url: null, address: null, city: null, price: null, beds: null, baths: null, sqft: null, year_built: null, hoa: null, taxes: null, lot_sqft: null, mls: null, status: null, open_houses: [], description: DESCRIPTION, photos: [], note: '' }

test('a Zillow page: every fact on the sheet is the listing’s own', () => {
  const l = { ...base, ...factsFromText(ZILLOW_PAGE), description: DESCRIPTION } as Listing
  const f = factsFromListing(l, ZILLOW_PAGE, DESCRIPTION)
  assert.equal(f.address, '120 Summerhill Ln')
  assert.equal(f.price, '$6,500,000')
  assert.equal(f.beds, '4')
  assert.equal(f.baths, '5')
  assert.equal(f.home, '3,995 sq ft')
  assert.equal(f.lot, '1.01 acres')
  assert.equal(l.lot_sqft, 43996)
  assert.equal(f.year, '1950')
  assert.equal(f.type, 'Single family')
  assert.equal(f.hoa, '$260/year')
  assert.equal(f.parking, '5-car garage')
  assert.equal(f.city, 'Woodside')
  assert.equal(f.neighborhood, 'Woodside Hills')
  assert.equal(f.schools, '')
})

test('the same page pasted as text reads the same', () => {
  const r = readListingText(ZILLOW_PAGE)
  assert.ok(r.ok)
  if (!r.ok) return
  const f = factsFromListing(r.listing, '', r.text ?? r.listing.description)
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$260/year', '5-car garage', 'Woodside', 'Woodside Hills'])
})

test('what the videos can mention comes from the description’s own words', () => {
  const labels = detailsFromText(DESCRIPTION, 12).map((d) => d.label)
  for (const want of ['Single level', 'Pool', 'Wine fridge', 'Walk-in closet', 'Outdoor kitchen', 'Outdoor shower', 'EV charger']) assert.ok(labels.includes(want), `${want} in ${labels.join(', ')}`)
})

test('baths: the labelled total, then the split, then the first count', () => {
  assert.equal(bathsFromText('4 beds 5 baths Room types: 3.5 Baths Bathrooms: 5 Full bathrooms: 3 Partial bathrooms: 2'), 5)
  assert.equal(bathsFromText('Full bathrooms: 3 Half bathrooms: 1'), 3.5)
  assert.equal(bathsFromText('Full Baths: 2 | Half Baths: 0'), 2)
  assert.equal(bathsFromText('4 bedroom, 3 baths, & 2 half baths'), 4)
  assert.equal(bathsFromText('2 Bedrooms 1 Full Baths 1 Half Baths'), 1.5)
  assert.equal(bathsFromText('2 full, 1 half'), 2.5)
  assert.equal(bathsFromText('Baths: 2 full, 1 half'), 2.5)
  assert.equal(bathsFromText('3 bd 2.5 ba 1,900 sqft'), 2.5)
  assert.equal(bathsFromText('2 bed 1 bath condo'), 1)
  assert.equal(bathsFromText('Total baths: 2.5'), 2.5)
  assert.equal(bathsFromText('a bright kitchen'), null)
})

test('HOA: the listing’s own period, never a month by mistake', () => {
  assert.equal(hoaFromText('$22/mo HOA ... HOA fee: $260 annually'), '$260/year')
  assert.equal(hoaFromText('HOA fee: $260 annually'), '$260/year')
  assert.equal(hoaFromText('HOA $410/month. Taxes $10,000.'), '$410/month')
  assert.equal(hoaFromText('HOA Dues $350/mo'), '$350/month')
  assert.equal(hoaFromText('HOA dues: $1,200 per year'), '$1,200/year')
  assert.equal(hoaFromText('HOA Fee: $900 Quarterly'), '$900/quarter')
  assert.equal(hoaFromText('Association Fee: $475 Monthly'), '$475/month')
  assert.equal(hoaFromText('$512/mo HOA'), '$512/month')
  assert.equal(hoaFromText('HOA fees $300'), '$300/month')
  assert.equal(hoaFromText('Has HOA: No'), null)
})

test('lot: acres or square feet, only when tied to the word lot', () => {
  assert.deepEqual(lotFromText('Built in 1950 1.01 Acres Lot $6,239,600 Zestimate'), { sqft: 43996, said: '1.01 acres' })
  assert.deepEqual(lotFromText('Lot Size: 1.01 Acres Features: Level'), { sqft: 43996, said: '1.01 acres' })
  assert.deepEqual(lotFromText('Lot size: 7,405 Square Feet'), { sqft: 7405, said: '7,405 sq ft' })
  assert.deepEqual(lotFromText('3 bed 2 bath 1,900 sqft 0.25 acre lot'), { sqft: 10890, said: '0.25 acres' })
  assert.deepEqual(lotFromText('1,340 sqft 5,000 sqft lot Built in 1957'), { sqft: 5000, said: '5,000 sq ft' })
  assert.deepEqual(lotFromText('Lot: 1 acre'), { sqft: 43560, said: '1 acre' })
  assert.equal(lotFromText('a cheap lot: $9,500, 3 bed'), null)
  assert.equal(lotFromText('3,995 sqft home with a pool'), null)
})

// the page's text as a person copies it: no headings between the labels
const COPIED = "For sale See all 22 photos $6,500,000 120 Summerhill Ln, Woodside, CA 94062 4 beds 5 baths 3,995 sqft Residential, Single Family Residence Built in 1950 1.01 Acres Lot $1,627/sqft $22/mo HOA What's special ELECTRIC CAR CHARGING STATION INVITING POOL SINGLE LEVEL OUTSIDE KITCHEN OUTSIDE SHOWERS " + DESCRIPTION + " Source: Bay East AOR,MLS#: 41152938 Facts & features Bedrooms: 4 Bathrooms: 5 Full bathrooms: 3 Partial bathrooms: 2 Room types: 4 Bedrooms, 3.5 Baths, Family Room, Office Number of fireplaces: 2 Total interior livable area: 3,995 sqft Garage spaces: 5 Levels: One Has private pool: Yes Lot Size: 1.01 Acres Home type: SingleFamily Year built: 1950 Subdivision: Woodside Hills Has HOA: Yes HOA fee: $260 annually"

test('copied page text with no headings: the neighborhood stops at the next label', () => {
  const r = readListingText(COPIED)
  assert.ok(r.ok)
  if (!r.ok) return
  const f = factsFromListing(r.listing, '', r.text ?? r.listing.description)
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood, f.schools], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$260/year', '5-car garage', 'Woodside', 'Woodside Hills', ''])
  const labels = detailsFromText(r.text ?? '', 12).map((d) => d.label)
  for (const want of ['EV charger', 'Pool', 'Single level', 'Outdoor kitchen', 'Outdoor shower', 'Wine fridge', 'Walk-in closet', 'Fireplace']) assert.ok(labels.includes(want), `${want} in ${labels.join(', ')}`)
})

// the listing's record as the Zillow page carries it (the fields and the
// nesting copied from the live page on Dec 14 2026; the values are its own)
const RECORD = { zpid: 15590802, streetAddress: '120 Summerhill Ln', city: 'Woodside', state: 'CA', zipcode: '94062', price: 6500000, bedrooms: 4, bathrooms: 5, livingArea: 3995, livingAreaValue: 3995, lotSize: 44152, lotAreaValue: 1.0136, lotAreaUnits: 'Acres', yearBuilt: 1950, homeType: 'SINGLE_FAMILY', homeStatus: 'FOR_SALE', monthlyHoaFee: 22, mlsid: '41152938', propertyTypeDimension: 'Single Family', description: DESCRIPTION,
  address: { city: 'Woodside', community: null, neighborhood: null, state: 'CA', streetAddress: '120 Summerhill Ln', subdivision: 'Woodside Hills', zipcode: '94062' },
  attributionInfo: { mlsId: '41152938', mlsName: 'Bay East AOR' }, openHouseSchedule: [],
  resoFacts: { associationFee: '$260 annually', bathrooms: 5, bathroomsFull: 3, bathroomsHalf: null, bedrooms: 4, elementarySchool: null, elementarySchoolDistrict: null, garageParkingCapacity: 5, hasAssociation: true, hasGarage: true, highSchool: null, highSchoolDistrict: null, hoaFee: '$260 annually', homeType: 'SingleFamily', levels: 'One', livingArea: '3,995 sqft', lotSize: '1.01 Acres', middleOrJuniorSchool: null, parkingCapacity: 5, parkingFeatures: ['Attached', 'Detached', 'Garage Door Opener'], propertySubType: ['Residential', 'Single Family Residence'], stories: 1, subdivisionName: 'Woodside Hills', yearBuilt: 1950 } }
const NEARBY = { zpid: 999, price: 100, bedrooms: 9, bathrooms: 9, address: { streetAddress: '1 Other St', city: 'Elsewhere' }, resoFacts: { hoaFee: '$1 monthly' } }
const zillowHtml = (cache: Record<string, unknown>) => `<html><head><title>x</title></head><body><div>4 beds 5 baths Room types: 3.5 Baths HOA fee: $999 monthly</div><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { componentProps: { gdpClientCache: JSON.stringify(cache) } } } })}</script></body></html>`
const LINK = 'https://www.zillow.com/homedetails/120-Summerhill-Ln-Woodside-CA-94062/15590802_zpid/'

test('Zillow: the listing’s own record is read, field for field', () => {
  const r = fromZillowData(zillowHtml({ 'NearbyQuery{"zpid":999}': { property: NEARBY }, 'ForSaleBotsQuery{"zpid":15590802}': { property: RECORD } }), LINK)
  assert.ok(r && r.ok)
  if (!r || !r.ok) return
  assert.equal(r.how, 'data')
  const f = factsFromListing(r.listing, r.text ?? '', r.listing.description)
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood, f.schools], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$260/year', '5-car garage', 'Woodside', 'Woodside Hills', ''])
  assert.equal(r.listing.mls, '41152938'); assert.equal(r.listing.status, 'Active'); assert.equal(r.listing.lot_sqft, 43996)
})

test('Zillow: another home’s record is never taken for the one in the link; no record, no read', () => {
  assert.equal(fromZillowData(zillowHtml({ 'NearbyQuery{"zpid":999}': { property: NEARBY } }), LINK), null)
  assert.equal(fromZillowData('<html><body>4 beds 5 baths</body></html>', LINK), null)
  assert.equal(fromZillowData('<script id="__NEXT_DATA__">{not json</script>', LINK), null)
})

test('Zillow: schools the record names, a monthly fee, no association', () => {
  const withSchools = { ...RECORD, monthlyHoaFee: 410, resoFacts: { ...RECORD.resoFacts, hoaFee: null, associationFee: null, elementarySchool: 'Oak Knoll', highSchool: 'Menlo-Atherton', highSchoolDistrict: 'Sequoia Union High', garageParkingCapacity: null } }
  const r = fromZillowData(zillowHtml({ k: { property: withSchools } }), LINK)
  assert.ok(r && r.ok); if (!r || !r.ok) return
  const f = factsFromListing(r.listing, r.text ?? '', r.listing.description)
  assert.equal(f.hoa, '$410/month')
  assert.match(f.schools, /Sequoia Union High School District/); assert.match(f.schools, /Elementary: Oak Knoll/); assert.match(f.schools, /High: Menlo-Atherton/)
  const none = fromZillowData(zillowHtml({ k: { property: { ...RECORD, monthlyHoaFee: null, resoFacts: { ...RECORD.resoFacts, hasAssociation: false, hoaFee: null, associationFee: null } } } }), LINK)
  assert.ok(none && none.ok && none.listing.hoa === null)
})
