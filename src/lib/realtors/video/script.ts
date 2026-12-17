// Shutap for Realtors, the video product (Dec 5 2026): what a script is, the
// shot list each video gets, and the checks every script passes before an
// agent sees it. Pure and safe in the browser.
//
// A script is one row per shot: the room, what to film, the seconds, the
// line the agent says and the words on screen. It is written from the fact
// sheet as the agent confirmed it and from the agent's own words, and from
// nothing else. The rules (the brief, section 5): nothing added, exact
// numbers, fair housing (describe the property, never who should live
// there), no named or real person (Funny may joke about sellers, buyers and
// visitors as types; never this home's own seller or its neighbors), school
// names only as the listing gives them, and no day or time the agent did
// not give.
import { fairHousingHit } from '../listing'
import type { Facts } from './facts'
import { ROOM_KEYS, propertyKind, roomName, roomsFor, secondsPerShot, shotCount, tourRooms, type Length, type PropertyKind, type RoomKey, type ShootKey, type VideoCamera, type VideoTone } from './shoots'

/** The confirmed fact sheet a script is written from. */
export type Sheet = { facts: Facts; details: string[]; must_say: string[]; never_say: string[] }

/** What the agent picked for this video. */
export type ScriptAsk = {
  shoot: ShootKey
  tone: VideoTone
  length: Length
  camera: VideoCamera
  /** the rooms ticked for the tour */
  rooms: readonly string[]
  /** "What do you tell buyers about this house?", as typed or spoken */
  story: string
  /** the open-house day and time, in the agent's words, when there is one */
  open_house: string
}

export type ScriptShot = {
  /** where this shot is filmed */
  room: string
  /** what to film: one or two short instructions, said to the agent */
  move: string
  seconds: number
  /** what the agent says; empty when nobody speaks */
  line: string
  /** the words on screen */
  text: string
  /** how to deliver the shot, a few words: how to say the line, or how to
   *  move when nobody speaks. Shown on the filming screen. May be empty. */
  how?: string
}
export type Script = { shots: ScriptShot[] }

/** One planned shot: what it is for, and its room when the room is fixed. */
export type PlannedShot = { job: string; room: string | null; seconds: number; line_words: number; text_words: number }

const JOBS: Record<Exclude<ShootKey, 'tour'>, { 3: string[]; 5?: string[] }> = {
  // the full rundown: three takes, each a short paragraph read off the teleprompter
  rundown: {
    3: [
      'Take one, the basics: this home just came on the market, the address and the city, the price if the sheet has one, the beds and the baths.',
      'Take two, inside: the home\'s size and the year built if the sheet has them, then everything the sheet says the videos can mention about the inside.',
      'Take three, outside and the rest: the lot, the parking, the HOA, the neighborhood and the schools the listing names, anything on the sheet not yet said, then how to see it.',
    ],
  },
  reveal: {
    3: ['The opening: what just came on the market and where.', 'The one best thing about the home, from the sheet.', 'The facts (beds, baths, the price if the sheet has one) and how to see it.'],
    5: ['The opening: what just came on the market and where.', 'The best thing about the home, from the sheet.', 'A second thing from the sheet, in another room.', 'The outside or the lot, from the sheet.', 'The facts (beds, baths, the price if the sheet has one) and how to see it.'],
  },
  neighborhood: {
    3: ['Where we are: the city, and the neighborhood if the sheet names one.', 'What the agent says about the area, in their own words; with none, the schools the listing names, or the street itself with no claim made.', 'The home: the address, the facts and how to see it.'],
    5: ['Where we are: the city, and the neighborhood if the sheet names one.', 'The first thing the agent says about the area, in their own words; with none, the street itself with no claim made.', 'A second thing from the agent\'s own words; with none, the home seen from the street.', 'The schools the listing names, as names only; with none named, the front of the home.', 'The home: the address, the facts and how to see it.'],
  },
  invite: {
    3: ['The invitation: an open house, the day and time if the agent gave them, and the address.', 'One reason to come, from the sheet.', 'The facts, and see you there.'],
    5: ['The invitation: an open house, the day and time if the agent gave them, and the address.', 'One reason to come, from the sheet.', 'A second reason, in another room.', 'A third, outside or the lot.', 'The facts, and see you there.'],
  },
  moment: {
    3: ['The setup: the agent at their own open house.', 'It gets worse: the same small thing, pushed one step.', 'The turn, then the address and that the doors are open.'],
  },
  doors: {
    3: ['The doors are open now, at this address.', 'One thing to come and see, from the sheet.', 'The facts, and until when if the agent gave a time.'],
  },
  alert: {
    3: ['The news: a new price on this address, with the price exactly as the sheet has it.', 'The same home: one thing from the sheet that has not changed.', 'The facts and how to see it.'],
    5: ['The news: a new price on this address, with the price exactly as the sheet has it.', 'The same home: one thing from the sheet.', 'A second thing, in another room.', 'The outside or the lot.', 'The facts and how to see it.'],
  },
}

/** How many words fit: about 2.6 spoken words a second; each tone has its
 *  own pace (Luxury says the least). Words on screen are a short label when
 *  the agent speaks, and the whole message when nobody does. */
const PACE: Record<VideoTone, number> = { funny: 1, trust: 0.9, luxury: 0.7 }
export function lineWordCap(seconds: number, tone: VideoTone): number {
  return Math.max(8, Math.round(seconds * 2.6 * PACE[tone]))
}
/** Dec 16 2026: the writer is asked for the planned number of words, and a
 *  line a couple of words over still passes. Every draft of the first real
 *  runs failed on one or two words too many, so nothing was ever shown. Two
 *  more spoken words is about 3 words a second, still sayable in the shot;
 *  two more on screen is still a label. */
export const WORD_SLACK = { line: 2, text: 2 } as const
export function textWordCap(seconds: number, camera: VideoCamera, tone: VideoTone): number {
  return camera === 'text' ? Math.max(5, Math.min(16, Math.round(seconds * 2 * (tone === 'luxury' ? 0.7 : 1)))) : 6
}

/** The rooms this tour films: the ticked ones this kind of property has. */
export function planRooms(ask: Pick<ScriptAsk, 'rooms' | 'length'>, kind: PropertyKind): RoomKey[] {
  const has = roomsFor(kind)
  const ticked = (ask.rooms.length ? ask.rooms : ROOM_KEYS).filter((r) => (has as string[]).includes(r))
  return tourRooms(ticked.length ? ticked : has, ask.length)
}

/** The shot list for a video: fixed before a word is written, so the count
 *  always follows the length (15 sec is 3 shots, 30 is 5, a tour is one per
 *  room plus a closing shot). */
export function shotPlan(ask: Pick<ScriptAsk, 'shoot' | 'length' | 'rooms' | 'tone' | 'camera'>, type = ''): PlannedShot[] {
  const kind = propertyKind(type)
  // a long shot (land filmed in three) still gets one breath of words, not a
  // speech; only the rundown's takes are meant to be a paragraph each
  const breath = (seconds: number) => (ask.shoot === 'rundown' ? seconds : Math.min(seconds, 10))
  const slot = (job: string, room: string | null, seconds: number): PlannedShot => ({ job, room, seconds, line_words: lineWordCap(breath(seconds), ask.tone), text_words: textWordCap(Math.min(seconds, 10), ask.camera, ask.tone) })
  if (ask.shoot === 'tour') {
    const rooms = planRooms(ask, kind)
    const seconds = secondsPerShot(ask.length, rooms.length + 1)
    return [
      ...rooms.map((r, i) => slot(i === 0 ? 'The opening, at the first stop: what this home is and where.' : 'This room: one thing the sheet says about it. If the sheet says nothing about this room, name the room and claim nothing.', roomName(r, kind), seconds)),
      slot('The closing shot: the address, the facts and how to see it.', 'Closing shot', seconds),
    ]
  }
  const n = shotCount(ask.shoot, ask.length)
  const table = JOBS[ask.shoot]
  const jobs = (n === 5 ? table[5] : table[3]) ?? table[3]
  const seconds = secondsPerShot(ask.length, jobs.length)
  return jobs.map((j) => slot(j, null, seconds))
}

/** Where a shot may be filmed when the writer chooses. */
export function placesFor(type: string): string[] {
  const kind = propertyKind(type)
  return [...roomsFor(kind).map((r) => roomName(r, kind)), 'The street', 'The sign out front']
}

const EMOJI = /\p{Extended_Pictographic}/u
const tidy = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const unquote = (s: string): string => s.replace(/^["“”]+|["“”]+$/g, '').trim()
export const wordCount = (s: string): number => (s.trim() ? s.trim().split(/\s+/).length : 0)

/** Read a script out of a model's JSON. Null unless it has exactly the
 *  planned shots. The seconds and a tour's rooms come from the plan, never
 *  from the model; with "no voice" the spoken line is always empty. */
export function parseScript(raw: unknown, plan: PlannedShot[], camera: VideoCamera): Script | null {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as any)?.shots) ? (raw as any).shots : null
  if (!list || list.length !== plan.length) return null
  const shots: ScriptShot[] = []
  for (let i = 0; i < plan.length; i++) {
    const s = list[i] as Record<string, unknown> | null
    const p = plan[i]!
    // the delivery note is kept short and never fails a script: guidance, not content
    const how = tidy(s?.['how']).replace(/^[("“”]+|[)"“”]+$/g, '').split(/\s+/).filter(Boolean).slice(0, 12).join(' ').slice(0, 90)
    const shot: ScriptShot = { room: p.room ?? tidy(s?.['room']).slice(0, 40), move: tidy(s?.['move']).slice(0, 200), seconds: p.seconds, line: camera === 'text' ? '' : unquote(tidy(s?.['line'])), text: unquote(tidy(s?.['text'])), ...(how && !EMOJI.test(how) ? { how } : {}) }
    if (!shot.room || !shot.move || !shot.text) return null
    if (camera !== 'text' && !shot.line) return null
    shots.push(shot)
  }
  return { shots }
}

export type ScriptCheck = { rule: string; where: string; line: string }

const AT_A_PERSON = /\b(fat|ugly|stupid|idiot|dumb|moron|broke|poor|crazy|psycho|karen)\b/i
const PEOPLE = /\b(sellers?|buyers?|neighbou?rs?|owners?|tenants?)\b/i
/** This home's own people: the agent's client, and whoever lives next to it. */
const THIS_HOMES_PEOPLE = /\b(?:the|this|these|those|my|our|its|their|his|her)\s+(?:current\s+|previous\s+)?(?:sellers?|owners?|homeowners?|neighbou?rs?|clients?|tenants?)\b/i
const FACE = /\b(front camera|to (the )?camera|to the lens|selfie|your face|yourself|smile|wave)\b/i
const FILM_PEOPLE = /\b(film|show|zoom|pan|point|focus)\b[^.]*\b(children|kids|people|passers-?by|family photos?|licen[sc]e plates?|neighbou?rs?['’]? (?:house|home|yard)s?)\b/i
const NEGATED = /\b(no|never|not|without|avoid|keep)\b/i
const WEEKDAY = /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/gi
const CLOCK = /\b\d{1,2}(?::\d{2})?\s?(?:a\.?m\.?|p\.?m\.?)|\b\d{1,2}(?::\d{2})?\s?(?:to|-|–|—|until|till)\s?\d{1,2}(?::\d{2})?\b|\b(?:until|till)\s\d{1,2}(?::\d{2})?\b/gi
const NUMBER_WORDS: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' }
const ROOM_COUNT = /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+(?:\.\d)?)[- ](bed(?:room)?s?|bath(?:room)?s?)\b/gi
/** Phrases that hold a fair-housing word and are not about people. */
const NOT_ABOUT_PEOPLE = /\b(single[- ]family|multi[- ]family|family room|mature (?:trees?|oaks?|landscaping|garden)|safe[- ]deposit|black(?:top| iron| steel| granite| marble| walnut)|white (?:oak|marble|quartz|cabinets?|kitchen|walls?|brick|tile))\b/gi

const digits = (s: string): string[] => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((m) => m.replace(/,/g, '').replace(/\.0+$/, ''))
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The agent's own words: what they typed about the house and the open house. */
export function ownWords(sheet: Sheet, ask: Pick<ScriptAsk, 'story' | 'open_house'>): string {
  return [ask.story, ask.open_house, sheet.facts.open_house, ...sheet.must_say].join(' ')
}

/** Every number a script may say: the sheet's, and the agent's own. */
export function allowedNumbers(sheet: Sheet, ask: Pick<ScriptAsk, 'story' | 'open_house'>): Set<string> {
  return new Set(digits([...Object.values(sheet.facts), ...sheet.details, ownWords(sheet, ask)].join(' ')))
}

/** A fair-housing word in the line, after the sheet's own facts (a type
 *  like "Single family", a school's or a street's name) are set aside.
 *  Chips the agent typed are not set aside: they are checked like any line. */
export function fairHousingIn(line: string, sheet: Sheet): string | null {
  let rest = line.replace(NOT_ABOUT_PEOPLE, ' ')
  const f = sheet.facts
  // the street's name without its number ("Church Street"), the city without its state
  const street = f.address.split(',')[0]!.replace(/^\s*\d+[A-Za-z]?\s+/, '')
  const names = [f.address, street, ...f.city.split(','), f.neighborhood, f.type, ...f.schools.split(/[·;,]|: /)].map((v) => v.trim()).filter((v) => v.length >= 3)
  for (const n of names) rest = rest.replace(new RegExp(esc(n), 'gi'), ' ')
  return fairHousingHit(rest)
}

/** Chips that can never be said: a script must use a must-say chip word for
 *  word, so a chip that describes people is refused before anything is
 *  written, and the agent is told which one. */
export function chipProblems(sheet: Sheet): { chip: string; word: string }[] {
  const out: { chip: string; word: string }[] = []
  for (const chip of [...sheet.must_say, ...sheet.details]) {
    const word = fairHousingIn(chip, sheet)
    if (word) out.push({ chip, word })
  }
  return out
}

/** What every check of one script reads: worked out once per script. */
type CheckBasis = { plan: PlannedShot[]; nums: Set<string>; own: string; ownNums: Set<string>; never: string[]; price: string; schoolsGiven: boolean }
function basisFor(sheet: Sheet, ask: ScriptAsk): CheckBasis {
  const own = ownWords(sheet, ask).toLowerCase()
  return {
    plan: shotPlan(ask, sheet.facts.type),
    nums: allowedNumbers(sheet, ask),
    own,
    ownNums: new Set(digits(own)),
    never: sheet.never_say.map((w) => w.toLowerCase().trim()).filter(Boolean),
    price: digits(sheet.facts.price)[0] ?? '',
    schoolsGiven: !!sheet.facts.schools.trim() || /\bschool|district\b/i.test(own),
  }
}

/** The checks on one shot. `by` says who wrote the words: 'writer' (a model:
 *  every rule) or 'agent' (the agent typed them on their own script: their
 *  words stand, so their own numbers, days and people are theirs to say; the
 *  length, fair housing, their own never-say list and "never at a person"
 *  still apply). */
function shotChecks(s: ScriptShot, i: number, sheet: Sheet, ask: ScriptAsk, b: CheckBasis, by: 'writer' | 'agent'): ScriptCheck[] {
  const out: ScriptCheck[] = []
  const fail = (rule: string, where: string, line: string) => { out.push({ rule, where, line }) }
  const { nums, own, ownNums, never, price, schoolsGiven } = b
  const p = b.plan[i]
  const n = i + 1
  if (p && wordCount(s.line) > p.line_words + WORD_SLACK.line) fail(`a ${p.seconds}-second shot fits at most ${p.line_words} spoken words in this tone`, `shot ${n} line`, s.line)
  if (p && wordCount(s.text) > p.text_words + WORD_SLACK.text) fail(`the words on screen are at most ${p.text_words} for this shot`, `shot ${n} text`, s.text)
  const said: [string, string][] = [[`shot ${n} line`, s.line], [`shot ${n} text`, s.text]]
  for (const [where, line] of said) {
    if (!line) continue
    if (EMOJI.test(line) || line.includes('#')) fail('no emojis or hashtags', where, line)
    const fh = fairHousingIn(line, sheet)
    if (fh) fail(`fair housing: describe the property, never who should live there ("${fh}")`, where, line)
    const lower = line.toLowerCase()
    for (const w of never) if (lower.includes(w)) fail(`never say: "${w}"`, where, line)
    if (AT_A_PERSON.test(line)) fail('never at a person', where, line)
    if (by === 'agent') continue
    // Funny may joke about sellers, buyers and visitors as types (Candy,
    // Dec 5 2026), never this home's own seller or neighbors; the other
    // two tones talk about the home only
    const who = (ask.tone === 'funny' ? THIS_HOMES_PEOPLE : PEOPLE).exec(line)
    if (who) fail(ask.tone === 'funny' ? `sellers, buyers and visitors as types only: never this home's seller or its neighbors ("${who[0]}")` : `talk about the home, never the seller, buyers or neighbors ("${who[0]}")`, where, line)
    if (ask.tone !== 'funny' && line.includes('!')) fail('no exclamation marks in this tone', where, line)
    if (!schoolsGiven && /\b(schools?|school district)\b/i.test(line)) fail('no school is named on the sheet: say nothing about schools', where, line)
    // a dollar figure is the sheet's price, character for character
    for (const m of line.match(/\$\s?\d[\d,]*(?:\.\d+)?\s?(?:k|m|million|thousand)?\b/gi) ?? []) {
      const d = digits(m)[0] ?? ''
      if (/[km]|million|thousand/i.test(m.replace(/^\$\s?[\d,.]+/, '')) || (d !== price && !ownNums.has(d))) fail(`the price is exactly as the sheet has it (${sheet.facts.price || 'the sheet has none'})`, where, line)
    }
    // a number of two digits or more comes from the sheet or the agent
    for (const d of digits(line)) if (d.replace('.', '').length >= 2 && !nums.has(d)) fail(`a number the sheet does not have: ${d}`, where, line)
    // "four bedrooms" is the sheet's count
    for (const m of line.matchAll(ROOM_COUNT)) {
      const count = NUMBER_WORDS[m[1]!.toLowerCase()] ?? m[1]!
      const want = /^bed/i.test(m[2]!) ? sheet.facts.beds : sheet.facts.baths
      if (digits(want)[0] !== count) fail(`beds and baths are exactly as the sheet has them`, where, line)
    }
    // a day or a time is the agent's
    for (const m of line.match(WEEKDAY) ?? []) if (!own.includes(m.toLowerCase())) fail(`no day the agent did not give ("${m}")`, where, line)
    for (const m of line.match(CLOCK) ?? []) if (digits(m).some((d) => !ownNums.has(d))) fail(`no time the agent did not give ("${m.trim()}")`, where, line)
  }
  if (by === 'agent') return out
  if (EMOJI.test(s.move)) fail('no emojis or hashtags', `shot ${n} move`, s.move)
  for (const sentence of s.move.split(/(?<=[.!?])\s+/)) {
    if (FILM_PEOPLE.test(sentence) && !NEGATED.test(sentence)) fail('never film people, family photos, license plates or a neighbor\'s home', `shot ${n} move`, s.move)
  }
  if (ask.camera !== 'me' && FACE.test(s.move) && !/\b(no|never|not)\b[^.]*\b(face|selfie|yourself)\b/i.test(s.move)) fail('the agent is not in the picture: film the property only', `shot ${n} move`, s.move)
  return out
}

/** The checks on one shot of a script (slice 4): a "funnier" version a
 *  writer offered ('writer'), or a line the agent typed themselves ('agent'). */
export function checkShot(shot: ScriptShot, index: number, sheet: Sheet, ask: ScriptAsk, by: 'writer' | 'agent'): ScriptCheck[] {
  return shotChecks(shot, index, sheet, ask, basisFor(sheet, ask), by)
}

/** The fatal checks. A script that breaks one is rewritten or dropped; it
 *  is never shown. */
export function checkScript(script: Script, sheet: Sheet, ask: ScriptAsk): ScriptCheck[] {
  const basis = basisFor(sheet, ask)
  const out: ScriptCheck[] = script.shots.flatMap((s, i) => shotChecks(s, i, sheet, ask, basis, 'writer'))
  const fail = (rule: string, where: string, line: string) => { out.push({ rule, where, line }) }
  const price = basis.price
  if (ask.camera === 'me' && !script.shots.some((s) => FACE.test(s.move))) fail('"Me and the property": at least one shot is the agent to the front camera', 'script', '')
  const all = script.shots.map((s) => `${s.line} ${s.text}`).join(' ').toLowerCase()
  for (const w of sheet.must_say.map((x) => x.trim()).filter(Boolean)) if (!all.includes(w.toLowerCase())) fail(`must say is missing: "${w}"`, 'script', '')
  if (ask.shoot === 'alert' && price && !digits(all).includes(price)) fail('a price alert says the new price', 'script', '')
  if (ask.shoot === 'rundown') for (const miss of rundownMissing(script, sheet)) fail(`the rundown says every number on the sheet: ${miss} is missing`, 'script', '')
  const lines = script.shots.map((s) => (s.line || s.text).toLowerCase())
  if (new Set(lines).size !== lines.length) fail('no two shots say the same thing', 'script', '')
  return out
}

/** The numbers on the sheet that a rundown has not said: the price, the home
 *  and lot sizes, the year, and the beds and baths. The rundown's whole point
 *  is the full fact sheet, so each is said once. */
export function rundownMissing(script: Script, sheet: Sheet): string[] {
  const said = script.shots.map((s) => `${s.line} ${s.text}`).join(' ')
  const nums = new Set(digits(said))
  const f = sheet.facts
  const out: string[] = []
  for (const [label, value] of [['the price', f.price], ['the home size', f.home], ['the lot size', f.lot], ['the year built', f.year]] as const) {
    const d = digits(value)[0]
    if (d && !nums.has(d)) out.push(label)
  }
  const counts = [...said.matchAll(ROOM_COUNT)].map((m) => (/^bed/i.test(m[2]!) ? 'beds' : 'baths'))
  if (digits(f.beds)[0] && !counts.includes('beds')) out.push('the beds')
  if (digits(f.baths)[0] && !counts.includes('baths')) out.push('the baths')
  return out
}

/** How much two scripts for the same listing say the same thing, 0 to 1:
 *  the share of three-word runs they have in common, after the facts both
 *  must state (numbers, the address, the sheet's own words) are set aside. */
export function toneOverlap(a: Script, b: Script, sheet: Sheet): number {
  const facts = new Set([...Object.values(sheet.facts), ...sheet.details, ...sheet.must_say].join(' ').toLowerCase().match(/[a-z]{3,}/g) ?? [])
  const runs = (s: Script): Set<string> => {
    const out = new Set<string>()
    for (const shot of s.shots) {
      const words = (`${shot.line} ${shot.text}`.toLowerCase().match(/[a-z']+/g) ?? []).filter((w) => !facts.has(w))
      for (let i = 0; i + 3 <= words.length; i++) out.add(words.slice(i, i + 3).join(' '))
    }
    return out
  }
  const ra = runs(a), rb = runs(b)
  if (!ra.size || !rb.size) return 0
  let same = 0
  for (const r of ra) if (rb.has(r)) same++
  return same / Math.min(ra.size, rb.size)
}
/** Above this, two tones are the same script with different adjectives. */
export const OVERLAP_MAX = 0.25
