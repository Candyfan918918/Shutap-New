// @ts-nocheck: run with tsx, not type-checked with the app
// Clicks every button of both "Customize first" menus in a simulated browser
// and checks that each one does what it says. Run from the repo root:
//   npm install --no-save jsdom@25 @testing-library/react@16 @testing-library/dom@10
//   npx tsx --tsconfig tsconfig.json --test scripts/checks/quick-menus.check.tsx
// (kept out of the regular test run: those three are not project dependencies)
import { JSDOM } from 'jsdom'
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://shutap.com/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true })
import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import React, { useState } from 'react'
const { render, screen, fireEvent, cleanup } = await import('@testing-library/react')
const { RealtorCustomMenu } = await import('../../src/components/quick/RealtorCustomMenu.tsx')
const { ShopCustomMenu } = await import('../../src/components/quick/ShopCustomMenu.tsx')
const { quickPick } = await import('../../src/lib/realtors/video/quick.ts')
const { ROOM_KEYS, roomsFor, shootsFor, defaultLength, cameraAllowed, STATUSES, TONES, CAMERAS: RV_CAMERAS } = await import('../../src/lib/realtors/video/shoots.ts')
const { VOICES, LENGTHS, CAMERAS, OFFERS, DEFAULT_LENGTH } = await import('../../src/lib/shops/shop.ts')

afterEach(() => cleanup())
const btn = (name: string | RegExp) => screen.getByRole('button', { name })
const pressed = (name: string | RegExp) => btn(name).getAttribute('aria-pressed') === 'true'

/** The realtor menu wired the way Flow.tsx wires it, with every tap recorded. */
function RealtorHarness({ log }: { log: string[] }) {
  const q = quickPick('listed')
  const [p, setP] = useState({ ...q, status: 'listed' as const, rooms: [...ROOM_KEYS] as any[] })
  const [row, setRow] = useState<string | null>(null)
  const [openTime, setOpenTime] = useState('')
  const [story, setStory] = useState('')
  const rooms = roomsFor('house')
  const ticked = p.rooms.filter((r: any) => rooms.includes(r))
  return <RealtorCustomMenu
    pick={p as any} rooms={rooms} ticked={ticked} kind="house" openTime={openTime} story={story} row={row}
    onRow={(k) => { setRow((r) => (r === k ? null : k)); log.push('row:' + k) }}
    onStatus={(s) => { const f = shootsFor(s)[0]!.key; setP((x: any) => ({ ...x, status: s, shoot: f, length: defaultLength(f), camera: cameraAllowed(f, x.camera) ? x.camera : 'me' })); log.push('status:' + s) }}
    onShoot={(s) => { setP((x: any) => ({ ...x, shoot: s, length: defaultLength(s), camera: cameraAllowed(s, x.camera) ? x.camera : 'me' })); log.push('shoot:' + s) }}
    onTone={(t) => { setP((x: any) => ({ ...x, tone: t })); log.push('tone:' + t) }}
    onLength={(n) => { setP((x: any) => ({ ...x, length: n })); log.push('length:' + n) }}
    onCamera={(c) => { setP((x: any) => ({ ...x, camera: c })); log.push('camera:' + c) }}
    onTick={(r) => { setP((x: any) => ({ ...x, rooms: x.rooms.includes(r) ? x.rooms.filter((y: any) => y !== r) : [...x.rooms, r] })); log.push('tick:' + r) }}
    onOpenTime={(v) => { setOpenTime(v); log.push('open:' + v) }}
    onStory={(v) => { setStory(v); log.push('story:' + v) }}
    mic={{ listening: false, loud: false, live: '', toggle: () => log.push('mic') }}
    onWrite={() => log.push('write:' + JSON.stringify({ ...p, rooms: ticked.length, openTime, story }))}
    note={null} filmable left={null}
  />
}

test('realtor menu: every row opens and closes, and every choice in it changes the setting shown', () => {
  const log: string[] = []
  render(<RealtorHarness log={log} />)
  // defaults: Funny, Quick reveal, 15 sec, property only with voiceover
  assert.ok(btn(/Tone.*Funny/)); assert.ok(btn(/Video.*Quick reveal/)); assert.ok(btn(/Who’s on camera.*voiceover/i))
  // Listing status: each status, and the video follows it
  fireEvent.click(btn(/^Listing status/))
  for (const s of STATUSES) { fireEvent.click(btn(new RegExp('^' + s.name + '$'))); assert.ok(pressed(new RegExp('^' + s.name + '$')), s.name) }
  fireEvent.click(btn('Just listed'))
  fireEvent.click(btn(/^Listing status/))
  assert.equal(screen.queryByRole('button', { name: 'Open house' }), null, 'row folds back')
  // Video: every video of Just listed
  fireEvent.click(btn(/^Video/))
  for (const s of shootsFor('listed')) { fireEvent.click(btn(new RegExp('^' + s.name))); assert.equal(btn(new RegExp('^' + s.name)).getAttribute('aria-pressed'), 'true', s.name) }
  fireEvent.click(btn(/^Quick reveal/))
  fireEvent.click(btn(/^Video/))
  // Tone: all three
  fireEvent.click(btn(/^Tone/))
  for (const x of TONES) { fireEvent.click(btn(new RegExp('^' + x.name + '$'))); assert.ok(pressed(new RegExp('^' + x.name + '$')), x.name) }
  fireEvent.click(btn(/^Tone/))
  // Length: both of Quick reveal
  fireEvent.click(btn(/^Length/))
  fireEvent.click(btn(/^30 sec/)); assert.ok(pressed(/^30 sec/)); fireEvent.click(btn(/^15 sec/)); assert.ok(pressed(/^15 sec/))
  fireEvent.click(btn(/^Length/))
  // Who's on camera: all three
  fireEvent.click(btn(/^Who’s on camera/))
  for (const c of RV_CAMERAS) { fireEvent.click(btn(new RegExp('^' + c.name.replace(/[()]/g, '.')))); assert.equal(btn(new RegExp('^' + c.name.replace(/[()]/g, '.'))).getAttribute('aria-pressed'), 'true', c.name) }
  fireEvent.click(btn(/^Who’s on camera/))
  // What you tell buyers: type, and Talk instead
  fireEvent.click(btn(/^What you tell buyers/))
  fireEvent.change(screen.getByRole('textbox', { name: /tell buyers/i }), { target: { value: 'Morning sun in the kitchen.' } })
  assert.ok(btn(/What you tell buyers.*Added/))
  fireEvent.click(btn('Talk instead'))
  // Write my script carries every choice
  fireEvent.click(btn('Write my script'))
  const w = log.find((l) => l.startsWith('write:'))!
  assert.match(w, /"shoot":"reveal"/); assert.match(w, /"tone":"luxury"/); assert.match(w, /"length":15/); assert.match(w, /"camera":"text"/); assert.match(w, /Morning sun/)
  assert.ok(log.includes('mic'))
})

test('realtor menu: rows that only some videos have (rooms, open-house time, length) show and work', () => {
  const log: string[] = []
  render(<RealtorHarness log={log} />)
  fireEvent.click(btn(/^Video/)); fireEvent.click(btn(/^The tour/))
  fireEvent.click(btn(/^Rooms to film/))
  const kitchen = btn(/^Kitchen$/)
  fireEvent.click(kitchen); assert.equal(btn(/^Kitchen$/).getAttribute('aria-pressed'), 'false')
  fireEvent.click(btn(/^Kitchen$/)); assert.equal(btn(/^Kitchen$/).getAttribute('aria-pressed'), 'true')
  // the full rundown comes in one length: no Length row
  fireEvent.click(btn(/^Video/)); fireEvent.click(btn(/^The full rundown/))
  assert.equal(screen.queryByRole('button', { name: /^Length/ }), null)
  // Open house: the invite has the open-house time row
  fireEvent.click(btn(/^Listing status/)); fireEvent.click(btn('Open house'))
  fireEvent.click(btn(/^Open house day and time/))
  fireEvent.change(screen.getByRole('textbox', { name: 'Open house day and time' }), { target: { value: 'Saturday 1 to 4pm' } })
  assert.ok(btn(/Open house day and time.*Saturday/))
  fireEvent.click(btn('Write my script'))
  assert.match(log.find((l) => l.startsWith('write:'))!, /"shoot":"invite".*Saturday 1 to 4pm/)
})

/** The small-business menu wired the way Flow.tsx wires it. */
function ShopHarness({ log }: { log: string[] }) {
  const [s, setS] = useState({ voice: 'warm' as const, length: DEFAULT_LENGTH, camera: 'me' as const, offer: 'freebie' as const, offer_text: '' })
  const [row, setRow] = useState<string | null>(null)
  const [day, setDay] = useState('')
  const [promote, setPromote] = useState('')
  return <ShopCustomMenu
    s={s as any} day={day} promote={promote} row={row}
    onRow={(k) => { setRow((r) => (r === k ? null : k)); log.push('row:' + k) }}
    onDay={(v) => { setDay(v); log.push('day') }} onPromote={setPromote}
    onVoice={(v) => setS((x: any) => ({ ...x, voice: v }))} onLength={(l) => setS((x: any) => ({ ...x, length: l }))} onCamera={(c) => setS((x: any) => ({ ...x, camera: c }))}
    onOffer={(o) => setS((x: any) => ({ ...x, offer: o }))} onOfferText={(v) => setS((x: any) => ({ ...x, offer_text: v }))}
    mic={{ mode: 'idle', loud: false, on: false, live: '', toggle: () => log.push('mic') }}
    onWrite={() => log.push('write:' + JSON.stringify({ ...s, day, promote }))} note={null}
  />
}

test('small business menu: every row opens, every choice changes the setting shown, and Write my skits carries them', () => {
  const log: string[] = []
  render(<ShopHarness log={log} />)
  fireEvent.click(btn(/^Anything fun happen today/))
  fireEvent.change(screen.getByRole('textbox', { name: 'What happened today' }), { target: { value: 'A dog ordered a latte.' } })
  assert.ok(btn(/Anything fun happen today.*Added/))
  fireEvent.click(btn('Talk instead'))
  fireEvent.click(btn(/^Anything to promote today/))
  fireEvent.change(screen.getByRole('textbox', { name: 'What to promote today' }), { target: { value: 'Pumpkin bread' } })
  assert.ok(btn(/Anything to promote today.*Pumpkin bread/))
  fireEvent.click(btn(/^Kind of funny/))
  for (const v of VOICES) { fireEvent.click(btn(new RegExp('^' + v.name + '$'))); assert.ok(pressed(new RegExp('^' + v.name + '$')), v.name) }
  fireEvent.click(btn(/^Length/))
  for (const l of LENGTHS) { fireEvent.click(btn(new RegExp('^' + l + ' sec$'))); assert.ok(pressed(new RegExp('^' + l + ' sec$')), String(l)) }
  fireEvent.click(btn(/^Who’s on camera/))
  for (const c of CAMERAS) { fireEvent.click(btn(new RegExp('^' + c.name.replace('+', '\\+') + '$'))); assert.ok(pressed(new RegExp('^' + c.name.replace('+', '\\+') + '$')), c.name) }
  fireEvent.click(btn(/^Code word/))
  // a freebie with nothing typed: Write my skits waits, and says why
  assert.equal(btn('Write my skits').hasAttribute('disabled'), true)
  assert.ok(screen.getByText(/Say what the code word gets them/))
  fireEvent.change(screen.getByRole('textbox', { name: /What do they get for free/ }), { target: { value: 'a free cookie' } })
  assert.equal(btn('Write my skits').hasAttribute('disabled'), false)
  for (const o of OFFERS) { fireEvent.click(btn(new RegExp('^' + o.name + '$'))); assert.ok(pressed(new RegExp('^' + o.name + '$')), o.name) }
  fireEvent.click(btn('No code word'))
  assert.equal(btn('Write my skits').hasAttribute('disabled'), false)
  fireEvent.click(btn('Write my skits'))
  const w = log.find((l) => l.startsWith('write:'))!
  assert.match(w, /"voice":"goofy"/); assert.match(w, /"length":30/); assert.match(w, /"camera":"faceless"/); assert.match(w, /"offer":"none"/); assert.match(w, /dog ordered/); assert.match(w, /Pumpkin bread/)
  assert.ok(log.includes('mic'))
})
