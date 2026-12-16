// Shutap for Realtors, "Shoot now" before sign-up (Dec 16 2026, Candy:
// "after the shoot is done, sign in to download"). A guest's script is not
// stored: it is handed to their browser with a signature, and when they sign
// in to save the video the script comes back with it. The signature proves
// the script is the one Shutap wrote for that listing and pick, with every
// check passed, and not text typed into the request. Pure but for the Web
// Crypto the server and the tests both have.
import type { QuickPick } from './quick'
import type { ScriptShot } from './script'

/** What is signed, in one fixed order: the home, the pick and every shot. */
export function quickPayload(address: string, pick: QuickPick, shots: readonly ScriptShot[]): string {
  return JSON.stringify([address.trim().toLowerCase(), pick.shoot, pick.tone, pick.length, pick.camera, shots.map((s) => [s.room, s.move, s.seconds, s.line, s.text, s.how ?? ''])])
}

async function mac(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode('shutap-quick-script:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const out = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload)))
  return [...out].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function signQuick(payload: string, secret: string): Promise<string> {
  if (!secret) throw new Error('no secret')
  return mac(payload, secret)
}

/** True only for the signature this server gave for exactly this payload. */
export async function checkQuick(payload: string, sig: string, secret: string): Promise<boolean> {
  if (!secret || !/^[0-9a-f]{64}$/.test(sig)) return false
  const want = await mac(payload, secret)
  let diff = 0
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i)
  return diff === 0
}
