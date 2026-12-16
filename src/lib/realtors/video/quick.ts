// Shutap for Realtors: "Shoot now" (Dec 16 2026, the shorter first video,
// slice 1). After "Is this the listing?" an agent can go straight to the
// camera: the video, its length, the tone and who is on camera are picked for
// them, and the script is written from the listing alone. "Customize first"
// is the flow as it was. Dark behind the `quickshoot` flag (admins see it).
// Pure: the picks only.
import { cameraAllowed, defaultLength, shootsFor, type Length, type SaleStatus, type ShootKey, type VideoCamera, type VideoTone } from './shoots'

export type QuickPick = { shoot: ShootKey; length: Length; tone: VideoTone; camera: VideoCamera }

/** Candy, Dec 16 2026: Funny first, with Trustworthy and Luxury one tap away
 *  in the Customize menu; and "Property only, my voiceover" (no face on
 *  camera for the first video). */
export const QUICK_TONE: VideoTone = 'funny'
export const QUICK_CAMERA: VideoCamera = 'voice'

/** The first video of the listing's status, at its default (shortest) length:
 *  Quick reveal for just listed, The invite for an open house, Price alert
 *  for a price change. */
export function quickPick(status: SaleStatus): QuickPick {
  const shoot = shootsFor(status)[0]!.key
  return { shoot, length: defaultLength(shoot), tone: QUICK_TONE, camera: cameraAllowed(shoot, QUICK_CAMERA) ? QUICK_CAMERA : 'me' }
}
