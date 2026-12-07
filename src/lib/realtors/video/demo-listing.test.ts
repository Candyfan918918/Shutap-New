import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_FACTS, DEMO_HOST, DEMO_LINK, DEMO_ROOMS, DEMO_RUNDOWN, DEMO_RUNDOWN_ASK, DEMO_SHEET, DEMO_TOUR, DEMO_TOUR_ASK } from './demo-listing'
import { CHIP_MAX, DETAILS_MAX } from './facts'
import { needsPrompter } from './guide'
import { checkScript, chipProblems, rundownMissing, shotPlan } from './script'
import { lengthLabel } from './shoots'

test('the demo listing is one real listing: its link, its site and a sheet the product would accept', () => {
  assert.match(DEMO_LINK, /^https:\/\/www\.redfin\.com\/CA\/Menlo-Park\/601-Palmer-Ln-94025\/home\/\d+$/)
  assert.ok(DEMO_LINK.includes(DEMO_HOST))
  assert.equal(DEMO_FACTS.address, '601 Palmer Ln')
  assert.ok(DEMO_SHEET.details.length <= DETAILS_MAX)
  for (const c of DEMO_SHEET.details) assert.ok(c.length <= CHIP_MAX, c)
  // no chip describes people
  assert.deepEqual(chipProblems(DEMO_SHEET), [])
  // nothing the listing's page did not give: no garage, no yard, no neighborhood, no HOA figure
  assert.equal(DEMO_FACTS.neighborhood, '')
  assert.equal(DEMO_FACTS.hoa, '')
  assert.ok(!DEMO_ROOMS.includes('yard') && !DEMO_ROOMS.includes('garage'))
})

test('the demo tour is the product\'s own shot list and passes every check a written script passes', () => {
  const plan = shotPlan(DEMO_TOUR_ASK, DEMO_FACTS.type)
  assert.deepEqual(DEMO_TOUR.shots.map((s) => [s.room, s.seconds]), plan.map((p) => [p.room, p.seconds]))
  assert.equal(lengthLabel('tour', 60, DEMO_ROOMS), '60 sec · 6 shots')
  assert.deepEqual(checkScript(DEMO_TOUR, DEMO_SHEET, DEMO_TOUR_ASK), [])
  // a garage or a yard is never claimed
  assert.ok(!/garage|yard|garden/i.test(DEMO_TOUR.shots.map((s) => `${s.line} ${s.text} ${s.move}`).join(' ')))
})

test('the demo rundown passes the same checks, says every number on the sheet, and is read off the teleprompter', () => {
  assert.equal(DEMO_RUNDOWN.shots.length, 3)
  assert.deepEqual(checkScript(DEMO_RUNDOWN, DEMO_SHEET, DEMO_RUNDOWN_ASK), [])
  assert.deepEqual(rundownMissing(DEMO_RUNDOWN, DEMO_SHEET), [])
  for (const s of DEMO_RUNDOWN.shots) assert.ok(needsPrompter(s.line), s.line)
})
