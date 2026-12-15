// The listing reader, checked against a real listing (Dec 14 2026): 120
// Summerhill Ln, Woodside, as Zillow printed it that day. A live test read
// the HOA as $260 a month (it is $260 a year), left the lot blank (1.01
// acres) and read the baths as 3.5 and then 6 (the listing says 5).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { factsFromText, fromZillowData, halfBathsAsHalves, homeFromLink, readListingText, readPage, sameHome } from './read.server'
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
  assert.equal(f.hoa, '$22/month')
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
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$22/month', '5-car garage', 'Woodside', 'Woodside Hills'])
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

test('HOA: always per month; a yearly or quarterly fee is divided down', () => {
  assert.equal(hoaFromText('$22/mo HOA ... HOA fee: $260 annually'), '$22/month')
  assert.equal(hoaFromText('HOA fee: $260 annually'), '$22/month')
  assert.equal(hoaFromText('HOA $410/month. Taxes $10,000.'), '$410/month')
  assert.equal(hoaFromText('HOA Dues $350/mo'), '$350/month')
  assert.equal(hoaFromText('HOA dues: $1,200 per year'), '$100/month')
  assert.equal(hoaFromText('HOA Fee: $900 Quarterly'), '$300/month')
  assert.equal(hoaFromText('HOA Fee: $1,500 Semi-Annually'), '$250/month')
  assert.equal(hoaFromText('Association Fee: $475 Monthly'), '$475/month')
  assert.equal(hoaFromText('Association Fee: $14,400 Annually'), '$1,200/month')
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
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood, f.schools], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$22/month', '5-car garage', 'Woodside', 'Woodside Hills', ''])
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
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.hoa, f.parking, f.city, f.neighborhood, f.schools], ['120 Summerhill Ln', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$22/month', '5-car garage', 'Woodside', 'Woodside Hills', ''])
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
  assert.equal(f.schools, 'Oak Knoll · Menlo-Atherton')
  // no school in the record's own fields: the ones the page lists by name; the glued district is not shown as a school
  const farm = { ...RECORD, assignedSchools: [{ name: 'Ormondale Elementary School', level: 'Elementary' }, { name: 'Corte Madera School', level: 'Elementary' }, { name: 'Woodside High School', level: 'High' }], resoFacts: { ...RECORD.resoFacts, elementarySchoolDistrict: 'PortolaValleyElementary', highSchoolDistrict: 'SequoiaUnionHigh' } }
  const fr = fromZillowData(zillowHtml({ k: { property: farm } }), LINK)
  assert.ok(fr && fr.ok); if (!fr || !fr.ok) return
  assert.equal(factsFromListing(fr.listing, fr.text ?? '', fr.listing.description).schools, 'Ormondale Elementary School · Corte Madera School · Woodside High School')
  assert.ok(!/PortolaValleyElementary|SequoiaUnionHigh/.test(fr.record ?? ''), 'the model is not shown a glued district')
  // only a district: spaced out, and named as a district
  const onlyDistrict = fromZillowData(zillowHtml({ k: { property: { ...RECORD, resoFacts: { ...RECORD.resoFacts, elementarySchoolDistrict: 'PortolaValleyElementary' } } } }), LINK)
  assert.ok(onlyDistrict && onlyDistrict.ok); if (!onlyDistrict || !onlyDistrict.ok) return
  assert.equal(factsFromListing(onlyDistrict.listing, onlyDistrict.text ?? '', onlyDistrict.listing.description).schools, 'Portola Valley Elementary School District')
  const none = fromZillowData(zillowHtml({ k: { property: { ...RECORD, monthlyHoaFee: null, resoFacts: { ...RECORD.resoFacts, hasAssociation: false, hoaFee: null, associationFee: null } } } }), LINK)
  assert.ok(none && none.ok && none.listing.hoa === null)
})

// A Redfin listing page: its schema.org record, in the shape copied from a
// live page on Dec 14 2026 (the home sits under mainEntity, the price under
// offers), and the words its fact boxes print. The values are this
// listing's own, as Redfin would state them.
const REDFIN_LD = { '@context': 'https://schema.org', '@type': ['Product', 'RealEstateListing'], name: '120 Summerhill Ln', description: 'This single level beautiful 4 bedroom, 3 baths, &amp; 2 half baths, a 5 car garage, and an inviting pool. Outside kitchen, outside showers, and pool. Electric car charging station.',
  mainEntity: { '@type': 'SingleFamilyResidence', accommodationCategory: 'Single Family Residential', name: '120 Summerhill Ln',
    address: { '@type': 'PostalAddress', addressCountry: 'US', addressLocality: 'Woodside', addressRegion: 'CA', postalCode: '94062', streetAddress: '120 Summerhill Ln' },
    amenityFeature: [{ '@type': 'LocationFeatureSpecification', name: 'Heating & cooling: Has A/C', value: true }, { '@type': 'LocationFeatureSpecification', name: 'Parking: 5 car garage', value: true }],
    floorSize: { '@type': 'QuantitativeValue', unitText: 'FTK', value: 3995 }, numberOfBathroomsTotal: 4, numberOfBedrooms: 4, yearBuilt: 1950 },
  offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', price: 6500000, priceCurrency: 'USD' } }
const redfinHtml = `<html><head><meta property="og:title" content="120 Summerhill Ln, Woodside, CA 94062 | MLS# 41152938 | Redfin"><script type="application/ld+json">${JSON.stringify({ '@type': 'Organization', name: 'Redfin' })}</script><script type="application/ld+json">${JSON.stringify(REDFIN_LD)}</script></head><body><div>Nearby homes $3,495,000 3 bed 2.5 bath 3,490 sq ft 133 Russell Ave, Portola Valley</div><div>For sale $6,500,000 4 bd 4 ba 3,995 sq ft 120 Summerhill Ln, Woodside, CA 94062 About this home ${'Lorem '.repeat(120)} Property Type Single-family Year Built 1950 Lot Size 1.01 acres Price/Sq.Ft. $1,627 Parking 5 car garage HOA Dues $22/month Community Woodside Hills</div></body></html>`

test('Redfin and other sites: the schema.org record, with the home one level down', () => {
  const r = readPage(redfinHtml, 'https://www.redfin.com/CA/Woodside/120-Summerhill-Ln-94062/home/1', 'redfin.com')
  assert.ok(r.ok); if (!r.ok) return
  assert.equal(r.how, 'jsonld')
  const f = factsFromListing(r.listing, r.text ?? '', r.listing.description)
  // the price, beds, baths, size and year are the record's, never the nearby home's
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.year, f.type, f.city], ['120 Summerhill Ln', '$6,500,000', '4', '4', '3,995 sq ft', '1950', 'Single family', 'Woodside'])
  assert.equal(f.parking, '5 car garage')
  // what the record leaves out is read from the page's own labels
  assert.equal(f.lot, '1.01 acres'); assert.equal(f.hoa, '$22/month')
  assert.match(r.listing.description, /3 baths, & 2 half baths/)
})

test('a schema.org record with the lot and split baths (a brokerage site)', () => {
  const ld = { '@type': 'SingleFamilyResidence', address: { streetAddress: '9 Oak Way', addressLocality: 'Menlo Park' }, numberOfBedrooms: 3, numberOfFullBathrooms: 2, numberOfPartialBathrooms: 1, floorSize: { value: 1850, unitCode: 'FTK' }, lotSize: { value: 0.25, unitText: 'acres' }, yearBuilt: 1962, offers: [{ price: '2395000' }], description: 'A bright home with a remodeled kitchen and a deck.' }
  const html = `<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body>${'word '.repeat(150)}</body></html>`
  const r = readPage(html, 'https://example-brokerage.com/listing/9-oak-way', 'example-brokerage.com')
  assert.ok(r.ok); if (!r.ok) return
  const f = factsFromListing(r.listing, r.text ?? '', r.listing.description)
  assert.deepEqual([f.address, f.price, f.beds, f.baths, f.home, f.lot, f.year, f.type, f.city], ['9 Oak Way', '$2,395,000', '3', '2.5', '1,850 sq ft', '0.25 acres', '1962', 'Single family', 'Menlo Park'])
})

test('the home a link names, read from the link itself', () => {
  assert.deepEqual(homeFromLink('https://www.redfin.com/CA/Woodside/120-Summerhill-Ln-94062/home/2032481'), { street: '120 Summerhill Ln', city: 'Woodside', state: 'CA', zip: '94062' })
  assert.deepEqual(homeFromLink('https://www.redfin.com/CA/San-Mateo/4B-Alder-Ct-94401/unit-4B/home/1'), { street: '4B Alder Ct', city: 'San Mateo', state: 'CA', zip: '94401' })
  assert.deepEqual(homeFromLink('https://www.realtor.com/realestateandhomes-detail/120-Summerhill-Ln_Woodside_CA_94062_M17265-48243'), { street: '120 Summerhill Ln', city: 'Woodside', state: 'CA', zip: '94062' })
  assert.deepEqual(homeFromLink('https://www.trulia.com/home/120-summerhill-ln-woodside-ca-94062-15590802'), { street: '120 Summerhill Ln Woodside', city: '', state: 'CA', zip: '94062', zpid: '15590802' })
  assert.equal(homeFromLink('https://www.redfin.com/city/20966/CA/Woodside'), null)
  assert.equal(homeFromLink('https://www.compass.com/listing/abc'), null)
  assert.equal(homeFromLink('not a link'), null)
})

test('a listing read from another site is kept only when it is the same address', () => {
  assert.ok(sameHome('120 Summerhill Ln', '120 Summerhill Lane'))
  assert.ok(sameHome('120 Summerhill Ln Woodside', '120 Summerhill Ln'))
  assert.ok(!sameHome('120 Summerhill Ln', '122 Summerhill Ln'))
  assert.ok(!sameHome('120 Summerhill Ln', '120 Summit Rd'))
  assert.ok(!sameHome('120 Summerhill Ln', null))
})

test('the AI reader is shown the site’s own record', () => {
  const z = fromZillowData(zillowHtml({ k: { property: RECORD } }), LINK)
  assert.ok(z && z.ok && z.record)
  if (!z || !z.ok) return
  for (const want of ['"bathrooms":5', '"lotSize":"1.01 Acres"', '"hoaFee":"$260 annually"', '"subdivisionName":"Woodside Hills"', '"price":6500000']) assert.ok(z.record!.includes(want), want)
  const r = readPage(redfinHtml, 'https://www.redfin.com/CA/Woodside/120-Summerhill-Ln-94062/home/1', 'redfin.com')
  assert.ok(r.ok && r.record && r.record.includes('"numberOfBathroomsTotal":4') && !r.record.includes('Organization'))
})

test('read from Zillow in place of another site: a half bath counts as a half, as that site shows it', () => {
  const farm = { ...RECORD, bathrooms: 5, resoFacts: { ...RECORD.resoFacts, bathrooms: 5, bathroomsFloat: 5, bathroomsFull: 4, bathroomsHalf: 1 } }
  const r = fromZillowData(zillowHtml({ k: { property: farm } }), LINK)
  assert.ok(r && r.ok); if (!r || !r.ok) return
  assert.equal(r.listing.baths, 5) // a Zillow link shows Zillow's own count
  const c = halfBathsAsHalves(r)
  assert.equal(c.listing.baths, 4.5)
  assert.match(c.record ?? '', /"bathrooms":4.5/); assert.ok(!/"bathrooms":5|"bathroomsFloat"/.test(c.record ?? ''))
  // the counts do not add up to the total (3 full, no half count, 5 in all): the total stands
  const s = fromZillowData(zillowHtml({ k: { property: RECORD } }), LINK)
  assert.ok(s && s.ok); if (!s || !s.ok) return
  assert.equal(halfBathsAsHalves(s).listing.baths, s.listing.baths)
})
