import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fairHousingHit } from '../listing'
import { PROMPTER_SPEEDS, cameraTip, filmPlan, needsPrompter, placeTip, prompterSeconds, shotGuide, speakSeconds, timingTip } from './guide'
import { prompterFor } from './film'
import { parseScript, shotPlan, type ScriptShot } from './script'
import { ROOM_KEYS, roomName } from './shoots'

const shot = (over: Partial<ScriptShot> = {}): ScriptShot => ({ room: 'Kitchen', move: 'Pan slowly across the counters.', seconds: 8, line: 'The kitchen was redone and I have been waiting all week to show someone.', text: 'The kitchen', ...over })

test('the instruction never changes the script: the agent reads the exact line they chose', () => {
  const s = shot({ how: 'dry; pause before "someone"' })
  const before = JSON.stringify(s)
  const g = shotGuide(s, 2, 8, { camera: 'me', tone: 'funny' }, 'back')
  assert.equal(JSON.stringify(s), before)
  assert.equal(prompterFor(s).words, s.line)
  assert.ok(!g.tips.some((t) => t.includes(s.line)))
})

test('how to say it: the script’s own note when it has one, the tone’s when it does not', () => {
  assert.equal(shotGuide(shot({ how: 'dry; pause before "someone"' }), 1, 3, { camera: 'me', tone: 'funny' }, 'back').how, 'dry; pause before "someone"')
  const f = shotGuide(shot(), 1, 3, { camera: 'me', tone: 'funny' }, 'back').how
  const t = shotGuide(shot(), 1, 3, { camera: 'me', tone: 'trust' }, 'back').how
  const l = shotGuide(shot(), 1, 3, { camera: 'me', tone: 'luxury' }, 'back').how
  assert.equal(new Set([f, t, l]).size, 3)
  // nobody speaks: the note is about moving the phone
  assert.match(shotGuide(shot({ line: '' }), 1, 3, { camera: 'text', tone: 'luxury' }, 'back').how, /move/i)
})

test('tips fit the room, the camera and the seconds of this shot', () => {
  assert.match(placeTip('Kitchen'), /counters/)
  assert.match(placeTip('Bathrooms'), /mirror/)
  assert.match(placeTip('The street'), /sidewalk/)
  assert.match(placeTip('Closing shot'), /whole home/)
  assert.match(placeTip('Somewhere new'), /upright/)
  for (const kind of ['house', 'condo', 'land'] as const) for (const r of ROOM_KEYS) assert.ok(!/^Phone upright/.test(placeTip(roomName(r, kind))), `${kind} ${r} has its own tip`)
  assert.match(cameraTip('front', 'me'), /lens/)
  assert.match(cameraTip('back', 'voice'), /Speak up/)
  assert.match(cameraTip('back', 'text'), /Nobody speaks/)
  assert.equal(speakSeconds('one two three four five six seven eight'), 3)
  assert.match(timingTip(shot()), /about 5 of your 8 seconds/)
  assert.match(timingTip(shot({ line: '', seconds: 5 })), /5 seconds of picture/)
  // a line longer than its shot never claims more seconds than there are
  assert.match(timingTip(shot({ seconds: 3 })), /about 3 of your 3 seconds/)
})

test('the first and the last shot get their own tip', () => {
  const pick = { camera: 'me', tone: 'trust' } as const
  assert.equal(shotGuide(shot(), 1, 5, pick, 'back').tips.length, 3)
  assert.match(shotGuide(shot(), 0, 5, pick, 'front').tips[3]!, /first thing people see/)
  assert.match(shotGuide(shot(), 4, 5, pick, 'back').tips[3]!, /end card/)
})

test('before you film: the shot list as chosen, and what to get ready for this video', () => {
  const ask = { shoot: 'tour', length: 60, rooms: [], tone: 'trust', camera: 'me' } as const
  const plan = shotPlan(ask, 'Single family')
  const script = parseScript({ shots: plan.map((p, i) => ({ room: p.room, move: i === 0 ? 'Front camera. Stand by the door.' : 'Move slowly through the room.', line: `Line ${i}.`, text: `Label ${i}` })) }, plan, 'me')!
  const p = filmPlan(script.shots, { camera: 'me', tone: 'trust', shoot: 'tour' })
  assert.equal(p.summary, '8 shots · about 64 seconds of filming')
  assert.deepEqual(p.shots.map((s) => s.room), script.shots.map((s) => s.room))
  assert.deepEqual(p.shots.map((s) => s.move), script.shots.map((s) => s.move))
  assert.ok(p.prep.some((x) => x.startsWith('Walk the route once') && x.includes('Front door → Living room')))
  assert.ok(p.prep.some((x) => x.startsWith('You are on camera for 1 shot')))
  assert.ok(p.prep.some((x) => x.includes('Every light on')))
  assert.ok(p.prep.some((x) => x.includes('No people')))
  const silent = filmPlan(script.shots, { camera: 'text', tone: 'luxury', shoot: 'doors' })
  assert.ok(silent.prep.some((x) => x.startsWith('Nobody speaks')))
  assert.ok(silent.prep.some((x) => x.includes('during the open house')))
  assert.ok(!silent.prep.some((x) => x.startsWith('You are on camera')))
})

test('no tip describes who should live in the home', () => {
  const all = [...ROOM_KEYS.flatMap((r) => (['house', 'condo', 'land'] as const).map((k) => placeTip(roomName(r, k)))), placeTip('The street'), placeTip('The sign out front'), placeTip('Closing shot'), cameraTip('front', 'me'), cameraTip('back', 'voice'), cameraTip('back', 'text')]
  for (const t of all) assert.equal(fairHousingHit(t), null, t)
})

test('a paragraph is read off the teleprompter: it scrolls at reading pace and is done before the take ends', () => {
  const short = 'Just listed in Menlo Park.'
  const long = Array.from({ length: 50 }, (_, i) => `word${i}`).join(' ')
  assert.equal(needsPrompter(short), false)
  assert.equal(needsPrompter(long), true)
  // 50 words at an easy pace is about 19 seconds; a 20-second take leaves a second spare
  assert.equal(prompterSeconds(long, 20), 19)
  assert.ok(prompterSeconds(long, 20, PROMPTER_SPEEDS[2]) < prompterSeconds(long, 20, PROMPTER_SPEEDS[1]))
  // slower never runs past the end of the take
  assert.equal(prompterSeconds(long, 20, PROMPTER_SPEEDS[0]), 19)
  assert.equal(prompterSeconds(short, 5), 3)
  assert.match(timingTip(shot({ line: long, seconds: 20 })), /scroll when you tap record/)
  const plan = filmPlan([shot({ line: long, seconds: 20 }), shot({ line: long, seconds: 20 }), shot({ line: long, seconds: 20 })], { camera: 'me', tone: 'funny', shoot: 'rundown' })
  assert.equal(plan.summary, '3 takes · about 60 seconds of filming')
  assert.ok(plan.prep.some((x) => x.startsWith('You read every take off the screen')))
})
