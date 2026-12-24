import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DETAILS_MAX, CHIP_MAX, FACT_FIELDS, cleanFacts } from './facts'
import { SAMPLE_DETAILS, SAMPLE_FACTS, SAMPLE_LINK, isSampleUrl } from './sample'

test('the sample listing knows its own link, however it is spelled', () => {
  assert.equal(isSampleUrl(SAMPLE_LINK), true)
  assert.equal(isSampleUrl(SAMPLE_LINK.replace('www.', '').replace(/\/$/, '') + '?utm=x'), true)
  assert.equal(isSampleUrl('https://www.zillow.com/homedetails/1-Other-St/1_zpid/'), false)
  assert.equal(isSampleUrl(null), false)
  assert.equal(isSampleUrl('not a link'), false)
})

test('the sample listing fits the fact sheet as it is stored', () => {
  assert.deepEqual(cleanFacts(SAMPLE_FACTS), SAMPLE_FACTS)
  for (const f of FACT_FIELDS) assert.ok(SAMPLE_FACTS[f.key].length <= f.max, `${f.key} is longer than ${f.max}`)
  assert.ok(SAMPLE_DETAILS.length <= DETAILS_MAX)
  for (const d of SAMPLE_DETAILS) assert.ok(d.length <= CHIP_MAX, `"${d}" is longer than ${CHIP_MAX}`)
})
