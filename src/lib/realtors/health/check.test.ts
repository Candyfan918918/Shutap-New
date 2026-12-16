import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardsFromSearch, corrections, pickForDay, realReads, sheetProblems, type Card } from './check'
import { EMPTY_FACTS } from '../video/facts'

// the shape of zillow.com/menlo-park-ca/ on Dec 14 2026 (fields copied from the live page)
const home = (o: Record<string, unknown>) => ({ zpid: '15598205', id: '15598205', rawHomeStatusCd: 'ForSale', marketingStatusSimplifiedCd: 'For Sale by Agent', detailUrl: 'https://www.zillow.com/homedetails/2171-Manzanita-Ave-Menlo-Park-CA-94025/15598205_zpid/', statusType: 'FOR_SALE', price: '$7,195,000', unformattedPrice: 7195000, address: '2171 Manzanita Ave, Menlo Park, CA 94025', addressStreet: '2171 Manzanita Ave', addressCity: 'Menlo Park', addressState: 'CA', addressZipcode: '94025', isUndisclosedAddress: false, beds: 5, baths: 5, area: 3805, isPaidBuilderNewConstruction: false, ...o })
const page = (list: unknown[]) => `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { searchPageState: { cat1: { searchResults: { listResults: list, mapResults: [] } } } } } })}</script></body></html>`

test('homes for sale are read from the results page; plans, hidden addresses and sold homes are not', () => {
  const cards = cardsFromSearch(page([
    home({}),
    home({ zpid: '2', detailUrl: '/homedetails/1-Oak-St-Menlo-Park-CA-94025/2_zpid/', addressStreet: '1 Oak St', unformattedPrice: 2100000, beds: 3, baths: 2, area: 1500 }),
    home({ zpid: '3', detailUrl: 'https://www.zillow.com/homedetails/Plan-A/3_zpid/', marketingStatusSimplifiedCd: 'New Construction Plan' }),
    home({ zpid: '4', detailUrl: 'https://www.zillow.com/homedetails/x/4_zpid/', isUndisclosedAddress: true }),
    home({ zpid: '5', detailUrl: 'https://www.zillow.com/homedetails/y/5_zpid/', statusType: 'SOLD' }),
    home({ zpid: '6', detailUrl: 'https://www.zillow.com/homedetails/z/6_zpid/', addressStreet: 'Oak Grove Ave' }),
    home({}), // the same home twice
  ]))
  assert.deepEqual(cards.map((c) => c.street), ['2171 Manzanita Ave', '1 Oak St'])
  assert.deepEqual(cards[0], { url: 'https://www.zillow.com/homedetails/2171-Manzanita-Ave-Menlo-Park-CA-94025/15598205_zpid/', street: '2171 Manzanita Ave', city: 'Menlo Park', state: 'CA', zip: '94025', price: 7195000, beds: 5, baths: 5, sqft: 3805 })
  assert.equal(cards[1]!.url, 'https://www.zillow.com/homedetails/1-Oak-St-Menlo-Park-CA-94025/2_zpid/')
  assert.deepEqual(cardsFromSearch('<html>no data</html>'), [])
  assert.deepEqual(cardsFromSearch('<script id="__NEXT_DATA__">{broken</script>'), [])
})

test('a different pair of homes each day', () => {
  const xs = ['a', 'b', 'c', 'd', 'e']
  assert.deepEqual(pickForDay(xs, 0), ['a', 'b'])
  assert.deepEqual(pickForDay(xs, 1), ['c', 'd'])
  assert.deepEqual(pickForDay(xs, 2), ['e', 'a'])
  assert.deepEqual(pickForDay(['a'], 9), ['a'])
})

const CARD: Card = { url: 'u', street: '2171 Manzanita Ave', city: 'Menlo Park', state: 'CA', zip: '94025', price: 7195000, beds: 5, baths: 5, sqft: 3805 }
const GOOD = { ...EMPTY_FACTS, address: '2171 Manzanita Ave', price: '$7,195,000', beds: '5', baths: '5', home: '3,805 sq ft', type: 'Single family', city: 'Menlo Park' }

test('a sheet that matches the site has no problems; each wrong or blank box is named', () => {
  assert.deepEqual(sheetProblems(GOOD, CARD), [])
  assert.deepEqual(sheetProblems(GOOD, null), [])
  assert.deepEqual(sheetProblems({ ...GOOD, baths: '3.5', home: '' }, CARD), ['home is blank', 'baths reads 3.5, the site shows 5'])
  assert.deepEqual(sheetProblems({ ...GOOD, price: '$7,159,000', address: '99 Other Rd' }, CARD), ['address reads "99 Other Rd", the site shows "2171 Manzanita Ave"', 'price reads $7,159,000, the site shows $7,195,000'])
  assert.deepEqual(sheetProblems({ ...EMPTY_FACTS }, null), ['address is blank', 'price is blank', 'beds is blank', 'baths is blank', 'home is blank', 'type is blank', 'city is blank'])
})

test('real reads: quiet under five reads, speaks up when most fail', () => {
  const ok = { via: 'link', found: true, ai: true }
  const blocked = { via: 'link', found: false, reason: 'blocked' }
  assert.deepEqual(realReads([blocked, blocked, blocked]).problems, [])
  assert.deepEqual(realReads([ok, ok, ok, blocked, blocked]).problems, [])
  const bad = realReads([ok, blocked, blocked, blocked, blocked, { via: 'link', found: true, sample: true }])
  assert.equal(bad.links, 5); assert.equal(bad.found, 1); assert.equal(bad.blocked, 4)
  assert.match(bad.problems[0]!, /only 1 of 5 listing links/)
  const silent = { via: 'link', found: true, ai: false, ai_why: 'timeout' }
  assert.match(realReads([silent, silent, silent, silent, ok]).problems[0]!, /answered only 1 of 5/)
  // a pasted read past its AI allowance was never asked, so it is not a miss
  assert.deepEqual(realReads(Array(6).fill({ via: 'pasted', found: true, ai: false, ai_why: 'allowance' })).problems, [])
})

test('corrections: a box agents change on 40% of link reads is named; pasted and typed sheets and the open-house time are not counted', () => {
  const edit = (field: string, source = 'link') => ({ field, source, host: 'zillow.com' })
  assert.deepEqual(corrections(3, [edit('hoa'), edit('hoa'), edit('hoa')]).problems, [])
  const c = corrections(10, [edit('hoa'), edit('hoa'), edit('hoa'), edit('hoa'), edit('lot'), edit('open_house'), edit('open_house'), edit('open_house'), edit('open_house'), edit('baths', 'pasted'), edit('baths', 'typed')])
  assert.deepEqual(c.by_box, { hoa: 4, lot: 1 })
  assert.deepEqual(c.problems, ['agents changed the hoa box on 4 of 10 listings read from a link in the last week'])
})

test('a land listing is not flagged for having no bedrooms, bathrooms or house', () => {
  const land = { address: '0 Misty Ridge Rd', price: '$1,950,000', type: 'Land', city: 'Redwood City', lot: '17.67 acres' } as any
  assert.deepEqual(sheetProblems(land, null), [])
  assert.deepEqual(sheetProblems({ ...land, type: 'Single family' }, null), ['beds is blank', 'baths is blank', 'home is blank'])
  assert.deepEqual(sheetProblems({ ...land, price: '' }, null), ['price is blank'])
})
