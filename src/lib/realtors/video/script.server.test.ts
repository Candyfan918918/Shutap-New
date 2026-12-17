import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_FACTS } from './facts'
import { AGENT_TOPICS, OPEN_HOUSE_TOPICS, SCRIPT_CAMERAS, SCRIPT_PROMPT_VERSION, SCRIPT_SHOOTS, SCRIPT_TONES } from './prompts.server'
import { brokenRules, judgeModels, keepStory, mendFromShots, promptFor, sheetBlock, touchLine, withKept, writeScriptLab, type Caller } from './script.server'
import { checkShot, parseScript, shotPlan, type Script, type ScriptAsk, type Sheet } from './script'
import { CAMERA_KEYS, SHOOTS, SHOOT_KEYS, TONE_KEYS } from './shoots'

// An invented listing, never a real one.
const SHEET: Sheet = {
  facts: { ...EMPTY_FACTS, address: '412 Alder Lane', price: '$2,150,000', beds: '3', baths: '2', type: 'Single family', city: 'Menlo Park, CA', schools: 'Menlo Park City School District' },
  details: ['Original hardwood floors', 'Heritage oak'], must_say: ['Offers due Tuesday'], never_say: ['cozy'],
}
const ASK: ScriptAsk = { shoot: 'reveal', tone: 'funny', length: 15, camera: 'me', rooms: [], story: '  The light at four   is why I took it. ', open_house: 'Saturday 1 to 4' }

test('every video, tone and camera choice has its own instructions', () => {
  for (const k of SHOOT_KEYS) assert.ok(SCRIPT_SHOOTS[k], k)
  for (const k of TONE_KEYS) assert.ok(SCRIPT_TONES[k]?.includes('STRUCTURE:'), k)
  for (const k of CAMERA_KEYS) assert.ok(SCRIPT_CAMERAS[k], k)
  assert.match(SCRIPT_PROMPT_VERSION, /^rscript-\d/)
  // three different structures, not one with other adjectives
  assert.equal(new Set(TONE_KEYS.map((k) => SCRIPT_TONES[k]!.split('STRUCTURE:')[1])).size, 3)
})

test('the prompt carries the sheet, the agent’s words and the exact shot list, with nothing left unfilled', () => {
  for (const s of SHOOTS) for (const length of s.lengths) for (const tone of TONE_KEYS) for (const camera of CAMERA_KEYS) {
    const ask: ScriptAsk = { ...ASK, shoot: s.key, length, tone, camera }
    const p = promptFor(SHEET, ask, [])
    assert.ok(!/\{\{[A-Z_]+\}\}|\(no [a-z_]+\)/.test(p), `${s.key} ${tone} ${camera}: unfilled`)
    const plan = shotPlan(ask, SHEET.facts.type)
    assert.ok(p.includes(`${length} seconds, ${plan.length} shots`))
    assert.ok(p.includes(`${plan.length}. `) && !p.includes(`\n${plan.length + 1}. `), `${s.key} ${length}: the shot list has ${plan.length} shots`)
  }
  // the rundown: three takes, each a paragraph
  const rundown = promptFor(SHEET, { ...ASK, shoot: 'rundown', length: 60 }, [])
  assert.ok(rundown.includes('THE FULL RUNDOWN') && rundown.includes('60 seconds, 3 shots') && rundown.includes('at most 52 spoken words'))
  const p = promptFor(SHEET, ASK, [])
  assert.ok(p.includes('Address: 412 Alder Lane'))
  assert.ok(p.includes('Price: $2,150,000'))
  assert.ok(p.includes('Original hardwood floors · Heritage oak'))
  assert.ok(p.includes('The light at four is why I took it.'))
  assert.ok(p.includes('Saturday 1 to 4'))
  assert.ok(p.includes('"Offers due Tuesday"') && p.includes('"cozy"'))
})

test('only Funny sees the joke bar and the agent topics; no voice means no spoken line', () => {
  assert.ok(promptFor(SHEET, ASK, []).includes('WHAT AGENTS JOKE ABOUT'))
  assert.ok(!promptFor(SHEET, { ...ASK, tone: 'trust' }, []).includes('WHAT AGENTS JOKE ABOUT'))
  assert.ok(!promptFor(SHEET, { ...ASK, tone: 'luxury' }, []).includes('WHAT AGENTS JOKE ABOUT'))
  assert.ok(promptFor(SHEET, { ...ASK, camera: 'text' }, []).includes('no spoken line'))
  // the open-house topics go only to the three open-house videos, and only in Funny
  const openHouse = "THE OPEN HOUSE, FROM THE AGENT'S SIDE"
  for (const shoot of ['invite', 'moment', 'doors'] as const) assert.ok(promptFor(SHEET, { ...ASK, shoot }, []).includes(openHouse), shoot)
  for (const shoot of ['reveal', 'tour', 'neighborhood', 'alert'] as const) assert.ok(!promptFor(SHEET, { ...ASK, shoot, length: shoot === 'tour' ? 60 : shoot === 'neighborhood' ? 30 : 15 }, []).includes(openHouse), shoot)
  assert.ok(!promptFor(SHEET, { ...ASK, shoot: 'moment', tone: 'trust' }, []).includes(openHouse))
})

test('a second tone is told what the first one said, so it is not the same script', () => {
  const plan = shotPlan({ ...ASK, tone: 'trust' }, SHEET.facts.type)
  const first = parseScript({ shots: plan.map((_, i) => ({ room: 'Front door', move: 'Front camera.', line: `Line number ${i} here.`, text: 'Label' })) }, plan, 'me')!
  const p = promptFor(SHEET, { ...ASK, tone: 'luxury' }, [], [{ tone: 'trust', script: first }])
  assert.ok(p.includes('ALREADY HAS THIS VIDEO IN ANOTHER TONE'))
  assert.ok(p.includes('TRUSTWORTHY:') && p.includes('Line number 0 here.'))
  assert.ok(!promptFor(SHEET, ASK, []).includes('ALREADY HAS THIS VIDEO'))
})

test('an empty sheet claims nothing; the story is kept as typed; the judge is never a writer', () => {
  assert.ok(sheetBlock({ facts: { ...EMPTY_FACTS, address: '1 A St' }, details: [], must_say: [], never_say: [] }).includes('claim no feature'))
  assert.ok(!sheetBlock(SHEET).includes('Open house'))
  assert.equal(keepStory('  a   b  '), 'a b')
  assert.equal(keepStory('x'.repeat(900)).length, 600)
  const writers = ['openai/gpt-5', 'google/gemini-3-flash-preview']
  const judges = judgeModels(writers)
  assert.equal(judges.length, 2)
  for (const j of judges) assert.ok(!writers.includes(j))
})

/* ── the run, with stand-in models (no model is called in a test) ── */
const TRUST: ScriptAsk = { ...ASK, tone: 'trust', story: '' }
const PLAIN: Sheet = { ...SHEET, must_say: [], never_say: [] }
const draft = (middle: string) => JSON.stringify({ shots: [
  { room: 'Front door', move: 'Front camera. Stand by the door.', line: 'Just listed in Menlo Park: 412 Alder Lane.', text: 'Just listed' },
  { room: 'Living room', move: 'Pan slowly across the floor.', line: middle, text: 'The floors' },
  { room: 'The street', move: 'Hold on the front of the home.', line: 'Three bedrooms, two baths, $2,150,000. Open house Saturday, 1 to 4.', text: '$2,150,000' },
] })
const GOOD_A = draft('The floors are the original hardwood.')
const GOOD_B = draft('Original hardwood floors run through the living room.')
const BROKEN = draft('Perfect for a growing family.')
const INVENTED = draft('The floors were refinished by hand last spring.')
const answer = (text: string) => ({ text, error: null }) as unknown as Awaited<ReturnType<Caller>>
const noAnswer = () => ({ text: '', error: 'timeout' }) as unknown as Awaited<ReturnType<Caller>>
/** Stand-in models: writers answer from a queue; a judge is a function of its prompt. */
function fake(writers: Record<string, string[]>, judge: (prompt: string, model: string) => string | null) {
  const asked: { model: string; prompt: string }[] = []
  const call = (async (o: { model: string; messages: { content: string }[] }) => {
    const prompt = o.messages[0]!.content
    asked.push({ model: o.model, prompt })
    if (o.model in writers) { const next = writers[o.model]!.shift(); return next === undefined ? noAnswer() : answer(next) }
    const v = judge(prompt, o.model)
    return v === null ? noAnswer() : answer(v)
  }) as unknown as Caller
  return { call, asked }
}
const io = (f: ReturnType<typeof fake>) => ({ call: f.call, writers: ['w1', 'w2'], judges: ['j1', 'j2'] })
const quiet = async <T>(run: () => Promise<T>): Promise<T> => { const was = console.warn; console.warn = () => {}; try { return await run() } finally { console.warn = was } }

test('two clean drafts: the judge reads both against the sheet and its pick is shown', async () => {
  const f = fake({ w1: [GOOD_A], w2: [GOOD_B] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }, { n: 2, unsupported: [] }], best: 2, why: 'more specific' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.candidates.length, 2)
  assert.equal(r.winner, 1)
  assert.equal(r.judge, 'j1')
  assert.equal(r.why, 'more specific')
  assert.equal(f.asked.length, 3)
})

test('a draft that states a fact the sheet does not give is dropped, even when the judge liked it', async () => {
  const f = fake({ w1: [INVENTED], w2: [GOOD_B] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: ['refinished by hand last spring'] }, { n: 2, unsupported: [] }], best: 1, why: 'x' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.winner, 1)
  assert.deepEqual(r.candidates[0]!.checks.map((c) => c.rule), ['a fact the sheet does not give'])
})

test('a broken rule is never shown: the writers are told which line broke which rule and try once more', async () => {
  const f = fake({ w1: [BROKEN, GOOD_A], w2: [BROKEN, GOOD_B] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }, { n: 2, unsupported: [] }], best: 1, why: 'ok' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.candidates.length, 4)
  assert.equal(r.winner, 2)
  const second = f.asked.filter((a) => a.model === 'w1')[1]!.prompt
  assert.ok(second.includes('YOUR LAST ATTEMPT BROKE THESE RULES') && second.includes('fair housing'))
  // nothing passes twice: nothing is shown
  const g = fake({ w1: [BROKEN, BROKEN], w2: [BROKEN, BROKEN] }, () => '{}')
  const none = await writeScriptLab(PLAIN, TRUST, [], io(g))
  assert.equal(none.winner, -1)
  assert.equal(none.candidates.length, 4)
})

test('a judge that does not answer is replaced by the second; with no reading at all, nothing is shown', async () => {
  await quiet(async () => {
    const f = fake({ w1: [GOOD_A], w2: [GOOD_B] }, (_p, model) => (model === 'j1' ? null : JSON.stringify({ drafts: [{ n: 1, unsupported: [] }, { n: 2, unsupported: [] }], best: 1, why: 'ok' })))
    const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
    assert.equal(r.winner, 0)
    assert.equal(r.judge, 'j2')
    const g = fake({ w1: [GOOD_A], w2: [GOOD_B] }, () => null)
    const none = await writeScriptLab(PLAIN, TRUST, [], io(g))
    assert.equal(none.winner, -1)
    assert.equal(none.judge, null)
  })
})

test('a writer that gives nothing usable is named; one good draft is still read and shown', async () => {
  await quiet(async () => {
    const f = fake({ w1: ['not json at all'], w2: [GOOD_B] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }], best: 1, why: 'only one' }))
    const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
    assert.equal(r.candidates.length, 1)
    assert.equal(r.winner, 0)
    assert.ok(r.lost[0]!.startsWith('w1: unreadable'))
  })
})

test('a second tone that says the first one again is rejected', async () => {
  const plan = shotPlan(TRUST, PLAIN.facts.type)
  const first = parseScript(JSON.parse(GOOD_A), plan, 'me')!
  const f = fake({ w1: [GOOD_A, GOOD_A], w2: [GOOD_A, GOOD_A] }, () => '{}')
  const r = await writeScriptLab(PLAIN, { ...TRUST, tone: 'luxury' }, [{ tone: 'trust', script: first }], io(f))
  assert.equal(r.winner, -1)
  assert.ok(r.candidates.every((c) => c.checks.some((k) => k.rule.startsWith('too close to the Trustworthy script'))))
})

test('the topic lists have people as types only: no children, no "the seller", no "the neighbors", nothing fair housing forbids', async () => {
  const { fairHousingHit } = await import('../listing')
  for (const list of [AGENT_TOPICS, OPEN_HOUSE_TOPICS]) {
    const topics = list.split('\n').filter((l) => l.startsWith('- '))
    assert.ok(topics.length >= 12)
    for (const t of topics) {
      assert.ok(!/\b(children|kids|the sellers?|the owners?|the neighbou?rs?|my (?:seller|client)s?)\b/i.test(t), t)
      assert.equal(fairHousingHit(t), null, t)
    }
  }
  assert.ok(AGENT_TOPICS.includes('Sellers, as a type (never this home\'s seller)') && AGENT_TOPICS.includes('Buyers, as a type'))
  assert.ok(AGENT_TOPICS.split('\n').filter((l) => l.startsWith('- ')).length >= 30)
})

/* ── the phone flow (slice 4): write it again, one line again, the agent's own line ── */
const asScript = (json: string): Script => parseScript(JSON.parse(json), shotPlan(TRUST, PLAIN.facts.type), 'me')!
const OK_JUDGE = () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }, { n: 2, unsupported: [] }], best: 1, why: 'ok' })

test('"Write it again": a locked shot comes back word for word, whatever the writer returned for it', async () => {
  const last = asScript(GOOD_A)
  const keep = { 1: last.shots[1]! }
  const f = fake({ w1: [draft('A different middle the writer tried to slip in.')], w2: [GOOD_B] }, OK_JUDGE)
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f), { keep, last: null })
  assert.ok(r.winner >= 0)
  for (const c of r.candidates) assert.equal(c.script.shots[1]!.line, 'The floors are the original hardwood.')
  // the writer was told which shot is locked
  assert.ok(f.asked[0]!.prompt.includes('THE AGENT LOCKED THESE SHOTS') && f.asked[0]!.prompt.includes('shot 2: [Living room]'))
  assert.deepEqual(withKept(asScript(GOOD_B), keep).shots[1], { ...last.shots[1]!, seconds: asScript(GOOD_B).shots[1]!.seconds })
})

test('"Write it again": the writer is shown the last script, and the same script again is not another one', async () => {
  const last = asScript(GOOD_A)
  const f = fake({ w1: [GOOD_A, GOOD_A], w2: [GOOD_A, GOOD_B] }, OK_JUDGE)
  const r = await quiet(() => writeScriptLab(PLAIN, TRUST, [], io(f), { keep: {}, last }))
  assert.ok(f.asked[0]!.prompt.includes('THE AGENT HAS SEEN THIS SCRIPT AND ASKED FOR ANOTHER'))
  assert.ok(r.winner >= 0)
  assert.equal(r.candidates[r.winner]!.script.shots[1]!.line, 'Original hardwood floors run through the living room.')
  assert.ok(r.candidates[0]!.checks.some((c) => c.rule.startsWith('the same script as before')))
  // a first script has no such block
  assert.ok(!promptFor(PLAIN, TRUST, []).includes('ASKED FOR ANOTHER') && !promptFor(PLAIN, TRUST, []).includes('LOCKED'))
})

test('one line again: only versions that pass every check are offered; a repeat, a rule broken or too long is dropped', async () => {
  const script = asScript(GOOD_A)
  const cap = shotPlan(TRUST, PLAIN.facts.type)[1]!.line_words
  const tooLong = Array.from({ length: cap + 1 }, () => 'floor').join(' ')
  const f = fake({ w1: [JSON.stringify({ options: ['The floors are the original hardwood.', 'Perfect for a growing family.', tooLong, 'Hardwood floors, original to the home.', 'The hardwood is 90 years old.'] })] }, () => null)
  const got = await touchLine(PLAIN, TRUST, script, 1, [], { call: f.call, writers: ['w1'] })
  assert.deepEqual(got, ['Hardwood floors, original to the home.'])
  assert.ok(f.asked[0]!.prompt.includes('shot 2, filmed at "Living room"') && f.asked[0]!.prompt.includes('the same thing said another way'))
  assert.ok(!/\{\{[A-Z_]+\}\}|\(no [a-z_]+\)/.test(f.asked[0]!.prompt))
  // Funny asks for funnier, and sees the joke bar
  const funny = fake({ w1: [JSON.stringify({ options: [] })], w2: [JSON.stringify({ options: [] })] }, () => null)
  assert.equal(await touchLine(PLAIN, { ...TRUST, tone: 'funny' }, script, 1, ['An earlier try.'], { call: funny.call, writers: ['w1', 'w2'] }), null)
  assert.ok(funny.asked[0]!.prompt.includes('a funnier version') && funny.asked[0]!.prompt.includes('WHAT AGENTS JOKE ABOUT') && funny.asked[0]!.prompt.includes('"An earlier try."'))
  // with "no voice" it is the words on screen that are rewritten
  const text: ScriptAsk = { ...TRUST, camera: 'text' }
  const silent = parseScript({ shots: [{ room: 'Front door', move: 'Hold on the door.', text: 'Just listed: 412 Alder Lane' }, { room: 'Living room', move: 'Pan across the floor.', text: 'Original hardwood floors' }, { room: 'The street', move: 'Hold on the home.', text: '3 bed, 2 bath, $2,150,000' }] }, shotPlan(text, PLAIN.facts.type), 'text')!
  const t = fake({ w1: [JSON.stringify({ options: ['The floors: original hardwood'] })] }, () => null)
  assert.deepEqual(await touchLine(PLAIN, text, silent, 1, [], { call: t.call, writers: ['w1'] }), ['The floors: original hardwood'])
  assert.ok(t.asked[0]!.prompt.includes('the words on screen'))
})

test('a line the agent typed stands (their own number, their own day), but not past the shot, fair housing or their never-say list', () => {
  const shot = asScript(GOOD_A).shots[1]!
  const mine = { ...shot, line: 'The roof is from 2019 and the sellers are in on Sunday.' }
  // a writer may not say it; the agent may
  assert.ok(checkShot(mine, 1, PLAIN, TRUST, 'writer').length > 0)
  assert.deepEqual(checkShot(mine, 1, PLAIN, TRUST, 'agent'), [])
  assert.ok(checkShot({ ...shot, line: 'Perfect for a growing family.' }, 1, PLAIN, TRUST, 'agent').some((c) => c.rule.startsWith('fair housing')))
  assert.ok(checkShot({ ...shot, line: 'It is a cozy room.' }, 1, SHEET, TRUST, 'agent').some((c) => c.rule.startsWith('never say')))
  const cap = shotPlan(TRUST, PLAIN.facts.type)[1]!.line_words
  // two words over the target still pass (Dec 16 2026); three over do not
  assert.deepEqual(checkShot({ ...shot, line: Array.from({ length: cap + 2 }, () => 'floor').join(' ') }, 1, PLAIN, TRUST, 'agent').filter((c) => c.rule.includes('spoken words')), [])
  assert.ok(checkShot({ ...shot, line: Array.from({ length: cap + 3 }, () => 'floor').join(' ') }, 1, PLAIN, TRUST, 'agent').some((c) => c.rule.includes('spoken words')))
})

/* Dec 16 2026: a third round, a script mended from clean shots, and the broken rules named without listing details */
const shots3 = (a: string, b: string, c: string) => JSON.stringify({ shots: [
  { room: 'Front door', move: 'Front camera. Stand by the door.', line: a, text: 'Just listed' },
  { room: 'Living room', move: 'Pan slowly across the floor.', line: b, text: 'The floors' },
  { room: 'The street', move: 'Hold on the front of the home.', line: c, text: '$2,150,000' },
] })
const OPEN = 'Just listed in Menlo Park: 412 Alder Lane.'
const CLOSE = 'Three bedrooms, two baths, $2,150,000. Open house Saturday, 1 to 4.'

test('a third round is tried when two are not enough', async () => {
  const f = fake({ w1: [BROKEN, BROKEN, GOOD_A], w2: [BROKEN, BROKEN, GOOD_B] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }, { n: 2, unsupported: [] }], best: 1, why: 'ok' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.candidates.length, 6)
  assert.equal(r.winner, 4)
})

test('when no draft is clean, a script is mended from the clean shots of several drafts, checked and read again', async () => {
  // w1 breaks shot 2 every time; w2 breaks shot 3 every time; each has the other's shot clean
  const a = shots3(OPEN, 'Perfect for a growing family.', CLOSE)
  const b = shots3(OPEN, 'The floors are the original hardwood.', 'Ideal for young families, $2,150,000.')
  const f = fake({ w1: [a, a, a], w2: [b, b, b] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: [] }], best: 1, why: 'ok' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.winner, r.candidates.length - 1)
  const shown = r.candidates[r.winner]!
  assert.equal(shown.script.shots[1]!.line, 'The floors are the original hardwood.')
  assert.equal(shown.script.shots[2]!.line, CLOSE)
  assert.deepEqual(shown.checks, [])
  assert.equal(shown.model, 'w1 + w2')
})

test('a mended script is still read for facts: one the reader rejects is never shown', async () => {
  const a = shots3(OPEN, 'Perfect for a growing family.', CLOSE)
  const b = shots3(OPEN, 'The floors are the original hardwood.', 'Ideal for young families, $2,150,000.')
  const f = fake({ w1: [a, a, a], w2: [b, b, b] }, () => JSON.stringify({ drafts: [{ n: 1, unsupported: ['original hardwood'] }], best: 1, why: 'x' }))
  const r = await writeScriptLab(PLAIN, TRUST, [], io(f))
  assert.equal(r.winner, -1)
})

test('no clean version of a shot anywhere: nothing is mended', async () => {
  const a = shots3(OPEN, 'Perfect for a growing family.', CLOSE)
  assert.equal(mendFromShots([{ script: parseScript(JSON.parse(a), shotPlan(TRUST, PLAIN.facts.type), TRUST.camera)!, model: 'w1', ms: 0, checks: [{ rule: 'x', where: 'shot 2 line', line: '' }] }], PLAIN, TRUST, 3), null)
})

test('the broken rules are named for the failure event without any quoted line, number or fact', () => {
  const run = { candidates: [
    { script: { shots: [] }, model: 'w1', ms: 0, checks: [{ rule: 'the price is exactly as the sheet has it ($2,150,000)', where: 'shot 3 line', line: 'x' }, { rule: 'never say: "cozy"', where: 'shot 2 text', line: 'x' }] },
    { script: { shots: [] }, model: 'w2', ms: 0, checks: [{ rule: 'a 5-second shot fits at most 13 spoken words in this tone', where: 'shot 1 line', line: 'x' }, { rule: 'a number the sheet does not have: 6,700', where: 'shot 2 line', line: 'x' }] },
  ] } as unknown as Parameters<typeof brokenRules>[0]
  const s = brokenRules(run)
  assert.ok(s.includes('shot line: the price is exactly as the sheet has it'))
  assert.ok(s.includes('shot line: a 5-second shot fits at most 13 spoken words'))
  assert.ok(!s.includes('2,150,000') && !s.includes('cozy') && !s.includes('6,700'))
})

test('a draft that is only too long has its long lines shortened, checked and read again', async () => {
  const plan = shotPlan(TRUST, PLAIN.facts.type)
  const long = Array.from({ length: plan[1]!.line_words + 6 }, () => 'hardwood').join(' ')
  const d = shots3(OPEN, long, CLOSE)
  const calls: string[] = []
  const call = (async (o: { model: string; messages: { content: string }[] }) => {
    const prompt = o.messages[0]!.content
    calls.push(o.model)
    if (prompt.startsWith('Shorten this')) return answer(JSON.stringify({ text: 'The floors are the original hardwood.' }))
    if (o.model === 'w1' || o.model === 'w2') return answer(d)
    return answer(JSON.stringify({ drafts: [{ n: 1, unsupported: [] }], best: 1, why: 'ok' }))
  }) as unknown as Caller
  const r = await writeScriptLab(PLAIN, TRUST, [], { call, writers: ['w1', 'w2'], judges: ['j1'] })
  assert.ok(r.winner >= 0)
  const shown = r.candidates[r.winner]!
  assert.equal(shown.script.shots[1]!.line, 'The floors are the original hardwood.')
  assert.ok(shown.model.endsWith('(shortened)'))
  assert.deepEqual(shown.checks, [])
})

test('a shortened line that adds a fact or breaks a rule is not used', async () => {
  const plan = shotPlan(TRUST, PLAIN.facts.type)
  const long = Array.from({ length: plan[1]!.line_words + 6 }, () => 'hardwood').join(' ')
  const d = shots3(OPEN, long, CLOSE)
  const call = (async (o: { model: string; messages: { content: string }[] }) => {
    const prompt = o.messages[0]!.content
    if (prompt.startsWith('Shorten this')) return answer(JSON.stringify({ text: 'Perfect for a growing family.' }))
    if (o.model === 'w1' || o.model === 'w2') return answer(d)
    return answer('{}')
  }) as unknown as Caller
  const r = await writeScriptLab(PLAIN, TRUST, [], { call, writers: ['w1', 'w2'], judges: ['j1'] })
  assert.equal(r.winner, -1)
})
