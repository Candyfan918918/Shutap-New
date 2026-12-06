import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FACTS } from './facts'
import { DEFAULT_CTA, EMPTY_AGENT, SCRIPTS_A_DAY, cardAllowed, cleanAgent, cleanEdits, cleanLocks, endCard, hasCard, mayFilm, scriptAllowance, videoTitle, videosLeftLine, withEdits, type RealtorUsage } from './plan'
import type { Script } from './script'

const usage = (p: Partial<RealtorUsage> & { used?: number; cap?: number | null; period?: 'day' | 'ever' } = {}): RealtorUsage =>
  ({ tier: p.tier ?? 'free', videos: { used: p.used ?? 0, cap: p.cap === undefined ? 3 : p.cap, period: p.period ?? 'ever' }, scripts_today: p.scripts_today ?? 0, scripts_cap: p.scripts_cap ?? SCRIPTS_A_DAY.free })

test('a script is free to ask for until the plan has no video left, or the day has had enough', () => {
  assert.deepEqual(scriptAllowance(usage({ used: 2 })), { ok: true })
  assert.deepEqual(scriptAllowance(usage({ used: 3 })), { ok: false, reason: 'limited' })
  assert.deepEqual(scriptAllowance(usage({ tier: 'basic', used: 1, cap: 1, period: 'day' })), { ok: false, reason: 'limited' })
  assert.deepEqual(scriptAllowance(usage({ scripts_today: SCRIPTS_A_DAY.free })), { ok: false, reason: 'enough_today' })
  // the plan comes before fair use: the limit screen, not "enough for today"
  assert.deepEqual(scriptAllowance(usage({ used: 3, scripts_today: 99 })), { ok: false, reason: 'limited' })
  // Pro, and the founder's account, have no video limit
  assert.deepEqual(scriptAllowance(usage({ tier: 'pro', used: 40, cap: null })), { ok: true })
})

test('the same script filmed again the same day is the same video; a new one needs a video left', () => {
  assert.ok(mayFilm(usage({ used: 2 }), false))
  assert.ok(!mayFilm(usage({ used: 3 }), false))
  assert.ok(mayFilm(usage({ used: 3 }), true))
  assert.ok(!mayFilm(usage({ tier: 'basic', used: 1, cap: 1, period: 'day' }), false))
  assert.ok(mayFilm(usage({ tier: 'pro', used: 9, cap: null }), false))
})

test('the line about what is left says what the plan counts', () => {
  assert.equal(videosLeftLine(usage({ used: 1 })), '2 of 3 free videos left')
  assert.equal(videosLeftLine(usage({ used: 5 })), '0 of 3 free videos left')
  assert.equal(videosLeftLine(usage({ tier: 'basic', used: 0, cap: 1, period: 'day' })), 'Today’s video is still yours to make')
  assert.match(videosLeftLine(usage({ tier: 'basic', used: 1, cap: 1, period: 'day' }))!, /unlocks tomorrow/)
  assert.equal(videosLeftLine(usage({ tier: 'pro', cap: null })), null)
})

test('the agent’s details are kept as typed, one line each, to length; a photo only when it is a small picture', () => {
  const card = cleanAgent({ name: '  Dana   Reyes ', brokerage: 'Alder & Pine Realty', license: 'DRE #01234567', phone: '650-555-0100', cta: 'Call or text for a showing 🏡', photo: 'data:image/jpeg;base64,AAAA' })
  assert.deepEqual(card, { name: 'Dana Reyes', brokerage: 'Alder & Pine Realty', license: 'DRE #01234567', phone: '650-555-0100', cta: 'Call or text for a showing', photo: 'data:image/jpeg;base64,AAAA' })
  assert.equal(cleanAgent({ name: 'x'.repeat(200) }).name.length, 60)
  assert.equal(cleanAgent({ name: 'Dana', photo: 'data:text/html;base64,PGI+' }).photo, null)
  assert.equal(cleanAgent({ name: 'Dana', photo: 'https://example.com/me.png' }).photo, null)
  assert.equal(cleanAgent({ name: 'Dana', photo: 'data:image/png;base64,' + 'A'.repeat(230_000) }).photo, null)
  assert.equal(EMPTY_AGENT.cta, DEFAULT_CTA)
  assert.ok(hasCard(card))
  for (const none of [cleanAgent(null), { ...EMPTY_AGENT }, cleanAgent({ name: 'D' })]) assert.ok(!hasCard(none))
  assert.ok(cardAllowed('basic') && cardAllowed('pro') && !cardAllowed('free') && !cardAllowed('guest'))
})

test('the free end card is the listing; the paid one adds who to call and stays a second longer', () => {
  const facts = { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2' }
  assert.deepEqual(endCard(facts, null), { name: '412 Alder Lane', place: '$2,150,000 · 3 bd · 2 ba', lines: [], cta: '', photo: null, seconds: 2, plain: false })
  const card = cleanAgent({ name: 'Dana Reyes', brokerage: 'Alder & Pine Realty', license: 'DRE #01234567', phone: '650-555-0100', cta: 'Call or text for a showing', photo: 'data:image/jpeg;base64,AAAA' })
  const paid = endCard(facts, card)
  assert.equal(paid.name, '412 Alder Lane')
  assert.deepEqual(paid.lines, ['Dana Reyes · Alder & Pine Realty', 'DRE #01234567 · 650-555-0100'])
  assert.equal(paid.cta, 'Call or text for a showing')
  assert.equal(paid.seconds, 3)
  // a headshot keeps the card dark; a logo gives it the logo's colour
  assert.equal(paid.plain, true)
  assert.equal(endCard(facts, { ...card, photo: 'data:image/png;base64,AAAA' }).plain, false)
  // only a name: one line, and no empty separators
  assert.deepEqual(endCard(facts, cleanAgent({ name: 'Dana Reyes' })).lines, ['Dana Reyes'])
  // a card with no name is no card
  assert.deepEqual(endCard(facts, cleanAgent({ brokerage: 'Alder & Pine' })).lines, [])
})

const SCRIPT: Script = { shots: [
  { room: 'Front door', move: 'Front camera.', seconds: 5, line: 'Just listed.', text: 'Just listed', how: 'dry' },
  { room: 'Kitchen', move: 'Pan the counters.', seconds: 5, line: 'The kitchen.', text: 'Kitchen', how: 'slow' },
] }

test('the agent’s own lines take the place of the written ones; a changed line loses its "how to say it" note', () => {
  const out = withEdits(SCRIPT, { '0': { line: 'It just hit the market.' }, '1': { text: 'The kitchen' } })
  assert.equal(out.shots[0]!.line, 'It just hit the market.')
  assert.equal(out.shots[0]!.how, undefined)
  assert.equal(out.shots[0]!.text, 'Just listed')
  // only the words on screen changed: the note on how to say the line still fits
  assert.equal(out.shots[1]!.text, 'The kitchen')
  assert.equal(out.shots[1]!.how, 'slow')
  assert.deepEqual(withEdits(SCRIPT, {}), SCRIPT)
  // the written script itself is never changed
  assert.equal(SCRIPT.shots[0]!.line, 'Just listed.')
})

test('stored edits and locks are read back only for shots the script has', () => {
  assert.deepEqual(cleanEdits({ '0': { line: ' Mine. ' }, '7': { line: 'x' }, a: { line: 'x' }, '1': { line: '  ', text: '' }, '-1': { text: 'x' } }, 2), { '0': { line: 'Mine.' } })
  assert.deepEqual(cleanEdits(null, 2), {})
  assert.deepEqual(cleanEdits('nope', 2), {})
  assert.deepEqual(cleanLocks([1, 0, 1, 5, -1, 'x', 0.5], 2), [0, 1])
  assert.deepEqual(cleanLocks({}, 2), [])
})

test('a video is named by its street address and the video made', () => {
  assert.equal(videoTitle('412 Alder Lane, Menlo Park, CA 94025', 'reveal'), '412 Alder Lane · Quick reveal')
  assert.equal(videoTitle('412 Alder Lane', 'rundown'), '412 Alder Lane · The full rundown')
})
