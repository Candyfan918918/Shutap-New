import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FACTS } from './facts'
import { boardRows, changesLine, dayLabel, factChanges, madeElsewhere, mergeRefresh } from './board'

test('the board lists every video of the status: made, a script waiting, or next', () => {
  const rows = boardRows('listed', [{ shoot: 'reveal', tone: 'funny', day: '2026-12-05' }, { shoot: 'reveal', tone: 'trust', day: '2026-12-06' }, { shoot: 'invite', tone: 'funny', day: '2026-12-06' }], [{ id: 's1', shoot: 'tour', tone: 'luxury', day: '2026-12-06' }, { id: 's2', shoot: 'reveal', tone: 'luxury', day: '2026-12-06' }], '2026-12-06')
  assert.deepEqual(rows.map((r) => [r.shoot, r.state, r.tag, r.script_id, r.made]), [
    ['reveal', 'made', 'Made today', 's2', 2],
    ['tour', 'script', 'Script ready', 's1', 0],
    ['neighborhood', 'next', 'Next', null, 0],
    ['rundown', 'next', 'Next', null, 0],
  ])
  assert.deepEqual(boardRows('price', [], [], '2026-12-06').map((r) => r.name), ['Price alert'])
  // a video made under another status is named, not lost
  assert.deepEqual(madeElsewhere('listed', [{ shoot: 'invite', tone: 'funny', day: '2026-12-06' }, { shoot: 'reveal', tone: 'funny', day: '2026-12-05' }]), ['The invite'])
  assert.deepEqual(madeElsewhere('open', [{ shoot: 'invite', tone: 'funny', day: '2026-12-06' }]), [])
})

test('a day reads as the board says it', () => {
  assert.equal(dayLabel('2026-12-06', '2026-12-06'), 'today')
  assert.equal(dayLabel('2026-12-05', '2026-12-06'), 'Dec 5')
  assert.equal(dayLabel('2027-01-14', '2026-12-06'), 'Jan 14')
  assert.equal(dayLabel('nonsense', '2026-12-06'), 'nonsense')
})

const OLD = { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2', parking: 'Carport (I checked)', city: 'Menlo Park, CA' }

test('a fresh read changes what the page now says, and keeps what only the agent gave', () => {
  const fresh = { ...EMPTY_FACTS, address: '412 alder lane', price: '$2,095,000', beds: '3', baths: '2', open_house: 'Saturday 1 to 4' }
  const changes = factChanges(OLD, fresh)
  assert.deepEqual(changes.map((c) => c.key), ['price', 'open_house'])
  assert.equal(changesLine(changes), 'Price: $2,150,000 → $2,095,000 · Open house: Saturday 1 to 4')
  const m = mergeRefresh({ facts: OLD, details: ['Heritage oak'] }, { facts: fresh, details: ['heritage oak', 'Quartz counters'] })
  assert.equal(m.facts.price, '$2,095,000')
  // the page gave no parking and no city: the agent's stay
  assert.equal(m.facts.parking, 'Carport (I checked)')
  assert.equal(m.facts.city, 'Menlo Park, CA')
  // the address differs only by case: not a change
  assert.equal(m.facts.address, '412 Alder Lane')
  assert.deepEqual(m.details, ['Heritage oak', 'Quartz counters'])
  assert.deepEqual(m.added, ['Quartz counters'])
  // nothing new on the page: nothing changes
  const none = mergeRefresh({ facts: OLD, details: [] }, { facts: { ...EMPTY_FACTS, price: '$2,150,000' }, details: [] })
  assert.deepEqual(none.changes, [])
  assert.deepEqual(none.facts, OLD)
})
