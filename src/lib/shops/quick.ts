// Shutap for small business: "Shoot now" (Dec 16 2026, the shorter first
// video). After "Is this your business?" an owner can go straight to the
// camera: one skit on the defaults, written from the business and today's
// calendar, with no story asked. Signing in comes when the video is saved
// (Candy, Dec 16 2026: "after the shoot is done, sign in to download").
// Dark behind the `quickshoot` flag. Pure: the defaults and what is signed.
import { LENGTHS, type Camera, type Length, type Offer, type Voice } from './shop'
import type { Skit } from './skit'

/** Candy, Dec 16 2026: "Me" on camera for small business. The rest is the
 *  shortest path to a first video: the friendly voice, the shortest length,
 *  no code word (it is offered from the Customize steps and on later videos). */
export const QUICK_SHOP: { voice: Voice; length: Length; camera: Camera; offer: Offer; offer_text: string } = { voice: 'warm', length: LENGTHS[0], camera: 'me', offer: 'none', offer_text: '' }

/** What is signed for a guest's skit, in one fixed order: the business and
 *  every word of the skit. */
export function quickSkitPayload(shop: { name: string; city: string }, skit: Skit): string {
  return JSON.stringify([shop.name.trim().toLowerCase(), shop.city.trim().toLowerCase(), QUICK_SHOP.voice, QUICK_SHOP.length, QUICK_SHOP.camera, skit.source, skit.title, skit.pitch, skit.hook, skit.shots.map((s) => [s.text, s.action]), skit.word, skit.caption])
}

/** The lines "Change this line" may change on the camera: the hook and each shot's words. */
export type CamLine = 'hook' | 'shot1' | 'shot2' | 'shot3'
export const skitLineOf = (skit: Skit, key: CamLine): string => (key === 'hook' ? skit.hook : skit.shots[Number(key.slice(-1)) - 1]?.text ?? '')
/** The skit with one line changed, and nothing else. */
export const withSkitLine = (skit: Skit, key: CamLine, text: string): Skit => (key === 'hook' ? { ...skit, hook: text } : { ...skit, shots: skit.shots.map((s, i) => (i === Number(key.slice(-1)) - 1 ? { ...s, text } : s)) })
