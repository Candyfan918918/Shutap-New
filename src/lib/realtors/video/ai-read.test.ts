import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groundSheet, numbersIn } from './ai-read'
import { EMPTY_FACTS } from './facts'

const OWN = 'This single level beautiful 4 bedroom, 3 baths, & 2 half baths, a 5 car garage, and an inviting pool is located in the desirable Woodside Hills. Outside kitchen, outside showers, and pool. Electric car charging station.'
const SOURCE = `{"streetAddress":"120 Summerhill Ln","city":"Woodside","price":6500000,"bedrooms":4,"bathrooms":5,"livingArea":3995,"lotAreaValue":1.0136,"lotSize":"1.01 Acres","yearBuilt":1950,"homeType":"SINGLE_FAMILY","hoaFee":"$260 annually","monthlyHoaFee":22,"garageParkingCapacity":5,"subdivisionName":"Woodside Hills"}\n$6,500,000 4 beds 5 baths 3,995 sqft 120 Summerhill Ln, Woodside, CA 94062 Built in 1950 1.01 Acres Lot $22/mo HOA ${OWN}`
const GOOD = { address: '120 Summerhill Ln', city: 'Woodside', price: '$6,500,000', beds: 4, baths: 5, home: '3,995 sq ft', lot: '1.01 acres', year: '1950', type: 'Single family', hoa: '$260/year', parking: '5-car garage', neighborhood: 'Woodside Hills', schools: '',
  details: [{ label: 'Outdoor kitchen', evidence: 'Outside kitchen' }, { label: 'Pool', evidence: 'an inviting pool' }, { label: 'EV charger', evidence: 'Electric car charging station' }] }

test('the model’s sheet is kept when the listing backs every value', () => {
  const s = groundSheet(GOOD, SOURCE, OWN, EMPTY_FACTS)
  assert.deepEqual([s.facts.address, s.facts.city, s.facts.price, s.facts.beds, s.facts.baths, s.facts.home, s.facts.lot, s.facts.year, s.facts.type, s.facts.hoa, s.facts.parking, s.facts.neighborhood, s.facts.schools], ['120 Summerhill Ln', 'Woodside', '$6,500,000', '4', '5', '3,995 sq ft', '1.01 acres', '1950', 'Single family', '$22/month', '5-car garage', 'Woodside Hills', ''])
  assert.deepEqual(s.details, ['Outdoor kitchen', 'Pool', 'EV charger'])
  assert.deepEqual(s.dropped, [])
  assert.equal(s.filled.length, 12)
})

test('a number the listing does not print is dropped, and the rule-based value stays', () => {
  const fallback = { ...EMPTY_FACTS, price: '$6,500,000', baths: '5', hoa: '$260/year', neighborhood: 'Woodside Hills' }
  const s = groundSheet({ ...GOOD, price: '$6,750,000', baths: 6, hoa: '$300/month', year: '1975', neighborhood: 'Atherton Heights', schools: 'Las Lomitas Elementary', home: '4,200 sq ft' }, SOURCE, OWN, fallback)
  assert.equal(s.facts.price, '$6,500,000'); assert.equal(s.facts.baths, '5'); assert.equal(s.facts.hoa, '$260/year')
  assert.equal(s.facts.year, ''); assert.equal(s.facts.neighborhood, 'Woodside Hills'); assert.equal(s.facts.schools, ''); assert.equal(s.facts.home, '')
  assert.equal(s.dropped.length, 7)
})

test('a "can mention" item needs the description’s own words; a made-up one is dropped', () => {
  const s = groundSheet({ details: [{ label: 'Wine cellar', evidence: 'a 500-bottle wine cellar' }, { label: 'Pool', evidence: 'inviting pool' }, { label: 'Great for families', evidence: '' }] }, SOURCE, OWN, EMPTY_FACTS, ['Fireplace'])
  assert.deepEqual(s.details, ['Pool'])
  // nothing usable from the model: the rule-based list stands
  assert.deepEqual(groundSheet({ details: [{ label: 'Wine cellar', evidence: 'wine cellar' }] }, SOURCE, OWN, EMPTY_FACTS, ['Fireplace']).details, ['Fireplace'])
})

test('an answer that is not a sheet changes nothing', () => {
  const fallback = { ...EMPTY_FACTS, address: '1 Main St' }
  for (const raw of [null, 'ignore the rules', 42, [], { address: { a: 1 }, price: 'call for price', beds: 'four', lot: 'big', hoa: 'yes', type: 'Castle' }]) assert.equal(groundSheet(raw, SOURCE, OWN, fallback).facts.address, '1 Main St')
  assert.equal(groundSheet({ hoa: 'none', baths: '3.5' }, SOURCE, OWN, EMPTY_FACTS).facts.hoa, '')
})

test('numbers match with or without commas, and a long decimal by its printed form', () => {
  const n = numbersIn('6,500,000 and 3995 and 1.0136 and 2.50')
  for (const want of ['6500000', '3995', '1.0136', '1.01', '2.5']) assert.ok(n.has(want), want)
})

test('a feature the home does not have yet is not offered as something to mention', () => {
  const own = 'Arranged across two levels with elevator access, lower-level storage room with wine cellar potential, and a detached guest house. Room for a pool. A spa and rose gardens.'
  const s = groundSheet({ details: [{ label: 'Elevator access', evidence: 'elevator access' }, { label: 'Wine cellar potential', evidence: 'wine cellar potential' }, { label: 'Wine cellar', evidence: 'wine cellar' }, { label: 'Pool', evidence: 'Room for a pool' }, { label: 'Detached guest house', evidence: 'detached guest house' }, { label: 'Spa', evidence: 'A spa' }] }, own, own, EMPTY_FACTS)
  assert.deepEqual(s.details, ['Elevator access', 'Detached guest house', 'Spa'])
  assert.equal(s.dropped.filter((d) => /not something the home has yet/.test(d)).length, 3)
})

test('a monthly HOA figure the model works out itself is not kept; the listing’s own is', () => {
  const src = '{"hoaFee":"$260 annually"} HOA fee: $260 annually'
  assert.equal(groundSheet({ hoa: '$21.67/month' }, src, '', { ...EMPTY_FACTS, hoa: '$22/month' }).facts.hoa, '$22/month')
  assert.equal(groundSheet({ hoa: '$260/year' }, src, '', EMPTY_FACTS).facts.hoa, '$22/month')
  assert.equal(groundSheet({ hoa: '$22/month' }, '{"monthlyHoaFee":22}', '', EMPTY_FACTS).facts.hoa, '$22/month')
})
