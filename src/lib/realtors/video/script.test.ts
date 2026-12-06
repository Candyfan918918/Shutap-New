import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FACTS } from './facts'
import { OVERLAP_MAX, checkScript, chipProblems, fairHousingIn, lineWordCap, parseScript, placesFor, planRooms, rundownMissing, shotPlan, textWordCap, toneOverlap, type Script, type ScriptAsk, type Sheet } from './script'
import { SHOOTS, TONE_KEYS, lengthLabel, propertyKind, roomName, roomsFor, shotCount, unitFor } from './shoots'

// An invented listing, never a real one.
const SHEET: Sheet = {
  facts: { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2', home: '1,640 sq ft', lot: '6,200 sq ft', year: '1952', type: 'Single family', parking: '2-car garage', city: 'Menlo Park, CA', neighborhood: 'The Willows', schools: 'Menlo Park City School District · Elementary: Laurel' },
  details: ['Original hardwood floors', 'Remodeled kitchen', 'Heritage oak'],
  must_say: [],
  never_say: [],
}
const ASK: ScriptAsk = { shoot: 'reveal', tone: 'trust', length: 15, camera: 'me', rooms: [], story: '', open_house: 'Saturday 1 to 4' }
const shot = (line: string, text = 'Just listed', move = 'Front camera. Stand by the door.', room = 'Front door') => ({ room, move, line, text })
const GOOD = { shots: [
  shot('Just listed in Menlo Park: 412 Alder Lane, three bedrooms, two baths.'),
  shot('The floors are the original hardwood.', 'Original hardwood floors', 'Pan slowly across the floor.', 'Living room'),
  shot('It is listed at $2,150,000. Open house Saturday, 1 to 4.', '$2,150,000', 'Hold on the front of the home.', 'The street'),
] }
const run = (raw: { shots: ReturnType<typeof shot>[] }, ask: ScriptAsk = ASK, sheet: Sheet = SHEET) => {
  const s = parseScript(raw, shotPlan(ask, sheet.facts.type), ask.camera)
  assert.ok(s, 'the script reads')
  return checkScript(s!, sheet, ask).map((c) => c.rule)
}
const withLine = (i: number, line: string, ask: ScriptAsk = ASK, sheet: Sheet = SHEET) => run({ shots: GOOD.shots.map((s, k) => (k === i ? { ...s, line } : s)) }, ask, sheet)

test('the shot list follows the length for every video, and matches the label in the product', () => {
  for (const s of SHOOTS) for (const length of s.lengths) for (const tone of TONE_KEYS) {
    const plan = shotPlan({ shoot: s.key, length, tone, camera: 'me', rooms: [] })
    assert.equal(plan.length, shotCount(s.key, length), `${s.key} ${length}`)
    assert.ok(lengthLabel(s.key, length).endsWith(`${plan.length} ${unitFor(s.key)}s`))
    assert.ok(Math.abs(plan.reduce((n, p) => n + p.seconds, 0) - length) <= plan.length, `${s.key} ${length} adds up`)
  }
  assert.equal(shotPlan({ shoot: 'reveal', length: 15, tone: 'funny', camera: 'me', rooms: [] }).length, 3)
  assert.equal(shotPlan({ shoot: 'invite', length: 30, tone: 'funny', camera: 'me', rooms: [] }).length, 5)
})

test('the tour has one shot for every room ticked, then the closing shot', () => {
  const all = shotPlan({ shoot: 'tour', length: 60, tone: 'trust', camera: 'voice', rooms: [] })
  assert.deepEqual(all.map((p) => p.room), ['Front door', 'Living room', 'Kitchen', 'Primary bedroom', 'Bathrooms', 'Backyard', 'Garage', 'Closing shot'])
  assert.deepEqual(shotPlan({ shoot: 'tour', length: 60, tone: 'trust', camera: 'voice', rooms: ['kitchen', 'front'] }).map((p) => p.room), ['Front door', 'Kitchen', 'Closing shot'])
  assert.deepEqual(shotPlan({ shoot: 'tour', length: 30, tone: 'trust', camera: 'voice', rooms: [] }).map((p) => p.room), ['Front door', 'Living room', 'Kitchen', 'Primary bedroom', 'Closing shot'])
})

test('the shot list fits the property: a condo has a building, land has no rooms', () => {
  assert.equal(propertyKind('Single family'), 'house')
  assert.equal(propertyKind('Condo'), 'condo')
  assert.equal(propertyKind('Land'), 'land')
  assert.equal(propertyKind(''), 'house')
  assert.deepEqual(roomsFor('land'), ['front', 'yard'])
  assert.equal(roomName('yard', 'condo'), 'Balcony or patio')
  assert.deepEqual(shotPlan({ shoot: 'tour', length: 60, tone: 'trust', camera: 'voice', rooms: [] }, 'Land').map((p) => p.room), ['The road in', 'The land', 'Closing shot'])
  assert.deepEqual(planRooms({ rooms: ['kitchen'], length: 60 }, 'land'), ['front', 'yard'])
  assert.ok(placesFor('Condo').includes('Building entrance'))
  assert.ok(!placesFor('Land').includes('Kitchen'))
})

test('each tone has its own pace: Luxury says the least', () => {
  assert.ok(lineWordCap(5, 'luxury') < lineWordCap(5, 'trust'))
  assert.ok(lineWordCap(5, 'trust') < lineWordCap(5, 'funny'))
  assert.equal(textWordCap(5, 'me', 'funny'), 6)
  assert.ok(textWordCap(5, 'text', 'funny') > 6)
})

test('a script reads only with exactly the planned shots; seconds and tour rooms come from the plan', () => {
  const plan = shotPlan(ASK, 'Single family')
  assert.equal(parseScript({ shots: GOOD.shots.slice(0, 2) }, plan, 'me'), null)
  assert.equal(parseScript({ shots: [...GOOD.shots, GOOD.shots[0]] }, plan, 'me'), null)
  assert.equal(parseScript({ shots: GOOD.shots.map((s) => ({ ...s, line: '' })) }, plan, 'me'), null)
  const s = parseScript({ shots: GOOD.shots.map((x) => ({ ...x, seconds: 99 })) }, plan, 'me')!
  assert.deepEqual(s.shots.map((x) => x.seconds), [5, 5, 5])
  const tourAsk: ScriptAsk = { ...ASK, shoot: 'tour', length: 30, rooms: ['front', 'kitchen'] }
  const tour = parseScript({ shots: [shot('a', 'a', 'm', 'Wrong room'), shot('b', 'b', 'm', 'Pool'), shot('c', 'c', 'm', 'x')] }, shotPlan(tourAsk), 'me')!
  assert.deepEqual(tour.shots.map((x) => x.room), ['Front door', 'Kitchen', 'Closing shot'])
  // nobody speaks: the line is always empty
  const silent = parseScript(GOOD, plan, 'text')!
  assert.deepEqual(silent.shots.map((x) => x.line), ['', '', ''])
})

test('a script that keeps to the sheet passes', () => {
  assert.deepEqual(run(GOOD), [])
})

test('exact numbers: the price as the sheet has it, no number the sheet lacks, beds and baths as given', () => {
  assert.ok(withLine(2, 'It is listed at $2.15 million.').some((r) => r.startsWith('the price is exactly')))
  assert.ok(withLine(2, 'It is listed at $2,100,000.').some((r) => r.startsWith('the price is exactly')))
  assert.ok(withLine(1, 'The kitchen was redone in 2021.').some((r) => r.startsWith('a number the sheet does not have: 2021')))
  assert.ok(withLine(0, 'Four bedrooms, two baths, at 412 Alder Lane.').some((r) => r.startsWith('beds and baths')))
  assert.deepEqual(withLine(0, 'Three bedrooms, two baths, built in 1952, on 6,200 square feet.'), [])
  // the agent's own words can give a number
  assert.deepEqual(withLine(1, 'The kitchen was redone in 2021.', { ...ASK, story: 'We redid the kitchen in 2021' }), [])
})

test('fair housing: the property, never who should live there; the sheet’s own names are set aside', () => {
  assert.ok(withLine(1, 'Perfect for a growing family.').some((r) => r.startsWith('fair housing')))
  assert.ok(withLine(1, 'A safe street with good schools.').some((r) => r.startsWith('fair housing')))
  assert.deepEqual(withLine(1, 'A single-family home with a family room.'), [])
  assert.equal(fairHousingIn('In the Menlo Park City School District', SHEET), null)
  assert.equal(fairHousingIn('Laurel is a great school', SHEET), 'great school')
  assert.equal(fairHousingIn('On Church Street', { ...SHEET, facts: { ...SHEET.facts, address: '12 Church Street' } }), null)
  assert.equal(fairHousingIn('Walk to church', SHEET), 'church')
})

test('people: Funny may joke about sellers and buyers as types, never this home’s seller or neighbors; the other tones talk about the home', () => {
  assert.ok(withLine(1, 'The sellers loved these floors.').some((r) => r.startsWith('talk about the home')))
  assert.ok(withLine(1, 'Buyers ask about these floors first.').some((r) => r.startsWith('talk about the home')))
  const funny: ScriptAsk = { ...ASK, tone: 'funny' }
  assert.deepEqual(withLine(1, 'Every seller says the floors are original. These actually are.', funny), [])
  assert.deepEqual(withLine(1, 'A buyer who is just looking will open every cabinet here.', funny), [])
  assert.deepEqual(withLine(1, 'A neighbor has waited years to see these floors.', funny), [])
  assert.ok(withLine(1, 'The seller swears these floors are original.', funny).some((r) => r.startsWith('sellers, buyers and visitors as types only')))
  assert.ok(withLine(1, 'My sellers painted over the good part.', funny).some((r) => r.startsWith('sellers, buyers and visitors as types only')))
  assert.ok(withLine(1, 'The neighbors will hate how nice these floors are.', funny).some((r) => r.startsWith('sellers, buyers and visitors as types only')))
  // fair housing does not bend for a joke
  assert.ok(withLine(1, 'Buyers with kids will fight over these floors.', funny).some((r) => r.startsWith('fair housing')))
  assert.deepEqual(withLine(1, 'It is in the Menlo Park City School District.'), [])
  const bare: Sheet = { ...SHEET, facts: { ...SHEET.facts, schools: '' } }
  assert.ok(withLine(1, 'It is near the schools.', ASK, bare).some((r) => r.startsWith('no school is named')))
})

test('no day or time the agent did not give', () => {
  assert.deepEqual(withLine(2, 'Open house Saturday, 1 to 4, at $2,150,000.'), [])
  assert.ok(withLine(2, 'Open house Sunday, 1 to 4.').some((r) => r.startsWith('no day the agent did not give')))
  assert.ok(withLine(2, 'Open house Saturday, 2 to 5.').some((r) => r.startsWith('no time the agent did not give')))
  assert.ok(withLine(2, 'Open house, until 6pm.', { ...ASK, open_house: '' }).some((r) => r.startsWith('no time the agent did not give')))
  assert.deepEqual(withLine(2, 'Come to the open house at 412 Alder Lane.', { ...ASK, open_house: '' }), [])
})

test('must say is in the script, never say is not, and a chip about people is handed back', () => {
  const must: Sheet = { ...SHEET, must_say: ['Offers due Tuesday'] }
  assert.ok(run(GOOD, ASK, must).some((r) => r.startsWith('must say is missing')))
  assert.deepEqual(withLine(1, 'Original hardwood floors. Offers due Tuesday.', ASK, must), [])
  assert.ok(run(GOOD, ASK, { ...SHEET, never_say: ['hardwood'] }).some((r) => r.startsWith('never say')))
  assert.deepEqual(chipProblems(SHEET), [])
  assert.deepEqual(chipProblems({ ...SHEET, must_say: ['Perfect for families'], details: ['Quiet neighborhood'] }).map((c) => c.chip), ['Perfect for families', 'Quiet neighborhood'])
})

test('who is on camera: "me" has a front-camera shot; the other two never show the agent', () => {
  const noFace = { shots: GOOD.shots.map((s) => ({ ...s, move: 'Pan slowly across the room.' })) }
  assert.ok(run(noFace).some((r) => r.startsWith('"Me and the property"')))
  assert.deepEqual(run(noFace, { ...ASK, camera: 'voice' }), [])
  assert.ok(run(GOOD, { ...ASK, camera: 'voice' }).some((r) => r.startsWith('the agent is not in the picture')))
})

test('filming guidance never asks to film people; each tone keeps its own manners', () => {
  const kids = { shots: GOOD.shots.map((s, i) => (i === 1 ? { ...s, move: 'Film the children playing next door.' } : s)) }
  assert.ok(run(kids).some((r) => r.startsWith('never film people')))
  const fine = { shots: GOOD.shots.map((s, i) => (i === 1 ? { ...s, move: 'Pan down the street. No people in the shot.' } : s)) }
  assert.deepEqual(run(fine), [])
  assert.ok(withLine(1, 'Original hardwood floors!').some((r) => r.startsWith('no exclamation marks')))
  assert.deepEqual(withLine(1, 'Original hardwood floors!', { ...ASK, tone: 'funny' }), [])
  const long = 'The floors are the original hardwood and they run the whole length of the house from the door to the back of it.'
  assert.ok(withLine(1, long).some((r) => r.includes('spoken words')))
  assert.ok(run({ shots: GOOD.shots.map((s) => ({ ...s, text: 'This is a very long label for words on screen' })) }).some((r) => r.startsWith('the words on screen')))
  assert.ok(run({ shots: [GOOD.shots[0]!, GOOD.shots[0]!, GOOD.shots[2]!] }).some((r) => r.startsWith('no two shots')))
})

test('a price alert says the new price', () => {
  const ask: ScriptAsk = { ...ASK, shoot: 'alert' }
  assert.deepEqual(run(GOOD, ask), [])
  assert.ok(run({ shots: GOOD.shots.map((s, i) => (i === 2 ? { ...s, line: 'Come see it Saturday, 1 to 4.', text: 'New price' } : s)) }, ask).some((r) => r.startsWith('a price alert says')))
})

test('two tones that say the same thing are caught; the shared facts are not counted', () => {
  const plan = shotPlan(ASK, 'Single family')
  const a = parseScript(GOOD, plan, 'me')! as Script
  assert.equal(toneOverlap(a, a, SHEET), 1)
  const b = parseScript({ shots: [
    shot('Every agent says this one will not last. I am every agent. 412 Alder Lane.'),
    shot('Original hardwood floors, older than my headshot and in better shape.', 'Original hardwood floors', 'Pan slowly across the floor.', 'Living room'),
    shot('Three bedrooms, two baths, $2,150,000. I will be the one by the door.', '$2,150,000', 'Hold on the front of the home.', 'The street'),
  ] }, plan, 'me')!
  assert.ok(toneOverlap(a, b, SHEET) < OVERLAP_MAX, String(toneOverlap(a, b, SHEET)))
  const copy = parseScript({ shots: GOOD.shots.map((s, i) => (i === 1 ? { ...s, line: 'The floors are the original, lovely hardwood.' } : s)) }, plan, 'me')!
  assert.ok(toneOverlap(a, copy, SHEET) > OVERLAP_MAX)
})

test('the full rundown: three takes of 20 seconds, each a paragraph, and every number on the sheet is said', () => {
  const ask: ScriptAsk = { ...ASK, shoot: 'rundown', length: 60, tone: 'funny' }
  const plan = shotPlan(ask, SHEET.facts.type)
  assert.deepEqual(plan.map((p) => p.seconds), [20, 20, 20])
  assert.ok(plan.every((p) => p.room === null && p.line_words === 52 && p.text_words === 6))
  // Luxury still says the least, and a paragraph is far more than a breath
  assert.ok(shotPlan({ ...ask, tone: 'luxury' }).every((p) => p.line_words === 36))
  assert.ok(plan[0]!.line_words > shotPlan({ ...ASK, shoot: 'tour', length: 60, tone: 'funny' })[0]!.line_words * 2)
  const takes = { shots: [
    shot('Just listed in Menlo Park: 412 Alder Lane. Three bedrooms, two baths, listed at $2,150,000. I know every agent says a home will not last. I say it too.', '412 Alder Lane'),
    shot('Inside, 1,640 square feet, built in 1952, with the original hardwood floors and a remodeled kitchen. The floors are older than my headshot and in better shape.', 'Built in 1952', 'Front camera. Stay where you are.', 'Living room'),
    shot('Outside, a 6,200 square foot lot with a heritage oak and a 2-car garage, in the Menlo Park City School District. Open house Saturday, 1 to 4.', 'Saturday 1 to 4', 'Front camera. End on a smile.', 'Backyard'),
  ] }
  assert.deepEqual(run(takes, ask), [])
  const script = parseScript(takes, plan, 'me')!
  assert.deepEqual(rundownMissing(script, SHEET), [])
  // leave the lot and the price out: both are named
  const thin = { shots: takes.shots.map((s, i) => ({ ...s, line: i === 0 ? 'Just listed in Menlo Park: 412 Alder Lane. Three bedrooms, two baths.' : i === 2 ? 'Outside, a heritage oak and a 2-car garage. Open house Saturday, 1 to 4.' : s.line })) }
  const fails = run(thin, ask)
  assert.ok(fails.some((r) => r.includes('the price is missing')))
  assert.ok(fails.some((r) => r.includes('the lot size is missing')))
  assert.ok(!fails.some((r) => r.includes('the beds')))
  // a sheet with no price or lot asks for neither
  assert.deepEqual(rundownMissing(parseScript(thin, plan, 'me')!, { ...SHEET, facts: { ...SHEET.facts, price: '', lot: '' } }), [])
  // other videos are never asked to say every number
  assert.ok(!run(GOOD, { ...ASK, tone: 'funny' }).some((r) => r.includes('every number')))
})
