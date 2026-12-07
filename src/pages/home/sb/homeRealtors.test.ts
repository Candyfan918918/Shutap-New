import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOME_REALTORS_HTML, HOME_RE_SCREENS, HOME_RE_H2, HOME_RE_LINKS, HOME_RE_NUMS, HOME_RE_PRICE, HOME_RE_SRC } from './homeRealtors'
import { SB_HOME_HTML } from './sbHomeMarkup'
import { SHOOTS } from '../../../lib/realtors/video/shoots'
import { PLANS, usd } from '../../../lib/pricing'

const text = HOME_REALTORS_HTML.replace(/<[^>]+>/g, ' ')

test('the homepage has one place for the Realtors section, and the section is whole', () => {
  assert.equal(SB_HOME_HTML.split('<!--REALTORS-->').length, 2)
  assert.ok(!SB_HOME_HTML.includes('id=\\"realtors\\"') && !SB_HOME_HTML.includes('id="realtors"'))
  assert.match(HOME_REALTORS_HTML, /^<article class="x-rv x-ch x-deep x-re" id="realtors"/)
  assert.match(HOME_REALTORS_HTML, /<\/article>$/)
  // six phones, one for each step, each naming a screen the demo has
  assert.deepEqual([...HOME_REALTORS_HTML.matchAll(/data-rv-screen="(\d+)"/g)].map((m) => Number(m[1])), HOME_RE_SCREENS.map((x) => x.at))
  assert.equal(HOME_RE_SCREENS.length, 6)
  for (const x of HOME_RE_SCREENS) assert.ok(x.at >= 0 && x.at <= 9 && x.line.length <= 64, x.line)
})

test('search words, every video, the real price and sourced numbers; nothing promised', () => {
  assert.equal(`${HOME_RE_H2.lead} ${HOME_RE_H2.rest}`, 'Real estate video ideas, from your own listing.')
  for (const w of ['Open house video ideas', 'Real estate TikTok ideas']) assert.ok(HOME_RE_LINKS.some((l) => l.text === w), w)
  for (const l of HOME_RE_LINKS) assert.match(l.href, /^\/realtors#(faq|why)$/)
  for (const s of SHOOTS) assert.ok(text.includes(s.name), s.name)
  assert.ok(HOME_RE_PRICE.includes(usd(PLANS.basic.amount)))
  assert.deepEqual(HOME_RE_NUMS.map((x) => x.n), ['39%', '45%'])
  assert.match(HOME_RE_SRC, /National Association of REALTORS/)
  assert.match(text, /AI illustrations, not real agents/)
  for (const w of ['generator', 'community', 'support', 'positive', 'caption', 'guarantee', 'go viral', 'more views', 'more leads', 'kit'])
    assert.ok(!new RegExp(`\\b${w}`, 'i').test(text.replace(/kitchen/gi, '')), `"${w}" is in the homepage Realtors section`)
})
