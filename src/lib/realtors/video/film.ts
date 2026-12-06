// Shutap for Realtors, the video product (Dec 5 2026, slice 3): the small
// rules of the filming screen. Pure and safe in the browser; the camera
// itself is in src/pages/realtors/video/Film.tsx.
import type { Facts } from './facts'
import { shotPlan, type Script, type ScriptAsk, type ScriptShot } from './script'
import type { VideoCamera } from './shoots'

export type Facing = 'front' | 'back'

/** Which camera a shot opens on. "Me and the property" films the agent for
 *  the shots whose guidance says so and the home for the rest; the other two
 *  never show the agent. The agent can always flip it. */
export function facingFor(move: string, camera: VideoCamera): Facing {
  return camera === 'me' && /\b(front camera|to (the )?camera|to the lens|selfie)\b/i.test(move) ? 'front' : 'back'
}

/** What the agent reads off the screen while filming a shot: the line they
 *  say, or the words on screen when nobody speaks. */
export function prompterFor(shot: { line: string; text: string }): { label: 'Say' | 'On screen'; words: string } {
  return shot.line ? { label: 'Say', words: shot.line } : { label: 'On screen', words: shot.text }
}

/** The free end card (the brief, section 6): the listing. The address big;
 *  under it the price, beds and baths the sheet has. */
export function endCardFor(facts: Pick<Facts, 'address' | 'price' | 'beds' | 'baths'>): { name: string; place: string } {
  const place = [facts.price.trim(), facts.beds.trim() && `${facts.beds.trim()} bd`, facts.baths.trim() && `${facts.baths.trim()} ba`].filter(Boolean).join(' · ')
  return { name: facts.address.trim(), place }
}

/** A name for the shots kept on this phone: the same script gives the same
 *  name, so a phone call or a closed tab brings the shots back, and another
 *  script never picks them up. */
export function clipKey(script: Script, camera: VideoCamera): string {
  const text = camera + '|' + script.shots.map((s) => `${s.room}|${s.seconds}|${s.line}|${s.text}`).join('\n')
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return `rv-${script.shots.length}-${(h >>> 0).toString(36)}`
}

/** The shots already filmed, in order: the kept ones up to the first gap. */
export function filmedSoFar<T>(kept: readonly (T | null | undefined)[]): T[] {
  const out: T[] = []
  for (const k of kept) { if (!k) break; out.push(k) }
  return out
}

/** A stand-in script for testing the camera before real scripts are in the
 *  flow (admin only): the planned shots with plain lines built from the
 *  sheet's own facts. Nothing is written by a model and nothing is claimed
 *  about any room. */
export function cameraTestScript(facts: Facts, ask: Pick<ScriptAsk, 'shoot' | 'length' | 'rooms' | 'tone' | 'camera'>): Script {
  const plan = shotPlan(ask, facts.type)
  const end = endCardFor(facts)
  const last = plan.length - 1
  return {
    shots: plan.map((p, i) => {
      const room = p.room ?? (i === 0 ? 'Front door' : i === last ? 'The street' : `Stop ${i + 1}`)
      const short = i === 0 ? `Camera test. ${end.name || 'This listing'}.` : i === last ? (end.place ? `${end.place}.` : 'The last shot.') : `Shot ${i + 1}: ${room.toLowerCase()}.`
      // the rundown is read off the teleprompter: a stand-in paragraph long enough to scroll
      const words = ask.shoot === 'rundown' ? `Teleprompter test, take ${i + 1} of ${plan.length}. ${short} These are stand-in words, here only so you can try reading from the screen. They scroll when you tap record. Read them at the pace they move, and keep your eyes near the lens. If the pace is not yours, stop, set Slower or Faster, and film the take again.` : short
      const move = ask.shoot === 'rundown' ? (ask.camera === 'me' ? 'Front camera. Hold the phone at eye level and read to the lens.' : `Film ${room.toLowerCase()} while you read. Move the phone slowly.`) : i === 0 && ask.camera === 'me' ? 'Front camera. Say the line to the lens.' : `Film ${room.toLowerCase()}. Move the phone slowly.`
      return { room, move, seconds: p.seconds, line: ask.camera === 'text' ? '' : words, text: i === last && end.place ? end.place : `${ask.shoot === 'rundown' ? 'Take' : 'Shot'} ${i + 1} of ${plan.length}` } satisfies ScriptShot
    }),
  }
}
