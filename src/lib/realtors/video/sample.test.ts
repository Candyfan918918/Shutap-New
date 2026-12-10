import { describe, expect, it } from 'vitest'
import { DETAILS_MAX, CHIP_MAX, FACT_FIELDS, cleanFacts } from './facts'
import { SAMPLE_DETAILS, SAMPLE_FACTS, SAMPLE_LINK, isSampleUrl } from './sample'

describe('the sample listing', () => {
  it('knows its own link, however it is spelled', () => {
    expect(isSampleUrl(SAMPLE_LINK)).toBe(true)
    expect(isSampleUrl(SAMPLE_LINK.replace('www.', '').replace(/\/$/, '') + '?utm=x')).toBe(true)
    expect(isSampleUrl('https://www.zillow.com/homedetails/1-Other-St/1_zpid/')).toBe(false)
    expect(isSampleUrl(null)).toBe(false)
    expect(isSampleUrl('not a link')).toBe(false)
  })
  it('fits the fact sheet as it is stored', () => {
    expect(cleanFacts(SAMPLE_FACTS)).toEqual(SAMPLE_FACTS)
    for (const f of FACT_FIELDS) expect(SAMPLE_FACTS[f.key].length).toBeLessThanOrEqual(f.max)
    expect(SAMPLE_DETAILS.length).toBeLessThanOrEqual(DETAILS_MAX)
    for (const d of SAMPLE_DETAILS) expect(d.length).toBeLessThanOrEqual(CHIP_MAX)
  })
})
