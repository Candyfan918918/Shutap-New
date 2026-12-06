// Shutap for Realtors, the video product (Dec 5 2026, slice 4): what the
// plan allows, the agent's own details for the paid end card, and the lines
// an agent changed on their script. Pure and safe in the browser; the counts
// come from the server (realtors-video.functions.ts).
//
// The brief, section 6. One count across products: a realtor video is counted
// with small-business videos (Free 3 in total, Basic 1 a Pacific day). A video
// counts when it is made; the same script's video made again the same day
// (a re-film, another text style) is the same video. Scripts are free to
// write and rewrite, within a daily fair-use number that no screen sells.
import type { BitTier } from '../../bits/shared'
import type { Facts } from './facts'
import { endCardFor } from './film'
import type { Script, ScriptShot } from './script'
import { shootByKey, type ShootKey } from './shoots'

/** Scripts one account may ask for in a Pacific day: every tone of a couple
 *  of videos, and a few "write it again". Each one is several model calls. */
export const SCRIPTS_A_DAY: Record<Exclude<BitTier, 'guest'>, number> = { free: 12, basic: 12, pro: 30 }
/** "Funnier" taps one account may make in a Pacific day (each is a model call). */
export const TOUCHES_A_DAY = 40

export type RealtorUsage = {
  tier: BitTier
  /** videos made, against the plan: 'ever' on Free, 'day' on Basic; cap null is no limit */
  videos: { used: number; cap: number | null; period: 'day' | 'ever' }
  scripts_today: number
  scripts_cap: number
}

export type ScriptAllowance = { ok: true } | { ok: false; reason: 'limited' | 'enough_today' }

/** May this account ask for a script now? 'limited' is the plan (the free 3
 *  are used, or today's Basic video is made): the limit screen shows.
 *  'enough_today' is fair use: the screen says to work with what is there. */
export function scriptAllowance(u: RealtorUsage): ScriptAllowance {
  if (u.videos.cap !== null && u.videos.used >= u.videos.cap) return { ok: false, reason: 'limited' }
  if (u.scripts_today >= u.scripts_cap) return { ok: false, reason: 'enough_today' }
  return { ok: true }
}

/** May this script be filmed into a video now? Yes while the plan has a video
 *  left, and always for a script whose video was already made today: making
 *  it again is the same video. */
export function mayFilm(u: RealtorUsage, madeToday: boolean): boolean {
  return madeToday || u.videos.cap === null || u.videos.used < u.videos.cap
}

/** "2 of 3 free videos left", "Today's video is still yours to make", or
 *  null when nothing is counted (Pro). */
export function videosLeftLine(u: RealtorUsage): string | null {
  if (u.videos.cap === null) return null
  const left = Math.max(0, u.videos.cap - u.videos.used)
  if (u.videos.period === 'ever') return `${left} of ${u.videos.cap} free video${u.videos.cap === 1 ? '' : 's'} left`
  return left ? 'Today’s video is still yours to make' : 'Today’s video is made. A new one unlocks tomorrow.'
}

/** The paid end card is for a paying plan. */
export function cardAllowed(tier: BitTier): boolean {
  return tier === 'basic' || tier === 'pro'
}

/** The agent's own details, for the end of their videos (paid plans). Kept
 *  as typed: it is their own business card, shown on their own video. */
export type AgentCard = {
  name: string
  brokerage: string
  /** as the agent shows it in their ads ("DRE #01234567") */
  license: string
  phone: string
  /** the last line of the video ("Call or text for a showing") */
  cta: string
  /** a headshot or logo, as a small data: image, or null */
  photo: string | null
}
export const AGENT_FIELDS = [
  { key: 'name', label: 'Your name', max: 60, placeholder: 'As it appears on your license' },
  { key: 'brokerage', label: 'Brokerage', max: 60, placeholder: '' },
  { key: 'license', label: 'License number', max: 40, placeholder: 'DRE #01234567' },
  { key: 'phone', label: 'Phone', max: 30, placeholder: '' },
  { key: 'cta', label: 'Last line of your videos', max: 40, placeholder: '' },
] as const satisfies readonly { key: keyof Omit<AgentCard, 'photo'>; label: string; max: number; placeholder: string }[]
export const DEFAULT_CTA = 'Call or text for a showing'
export const EMPTY_AGENT: AgentCard = { name: '', brokerage: '', license: '', phone: '', cta: DEFAULT_CTA, photo: null }

const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/
const EMOJI = /\p{Extended_Pictographic}/gu

/** The card as it is stored: each field trimmed to its length, one line, no
 *  emoji; a photo only when it is a small picture. */
export function cleanAgent(raw: Partial<Record<keyof AgentCard, unknown>> | null | undefined): AgentCard {
  const out: AgentCard = { ...EMPTY_AGENT, cta: '' }
  for (const f of AGENT_FIELDS) {
    const v = raw?.[f.key]
    out[f.key] = typeof v === 'string' ? v.replace(EMOJI, '').replace(/\s+/g, ' ').trim().slice(0, f.max) : ''
  }
  const p = raw?.photo
  out.photo = typeof p === 'string' && p.length <= 220_000 && PHOTO.test(p) ? p : null
  return out
}

/** A card says who the agent is: at least a name. */
export function hasCard(card: AgentCard | null | undefined): card is AgentCard {
  return !!card && card.name.trim().length >= 2
}

/** The end card of a video. Free: the listing (address, then price, beds and
 *  baths). Paid, once the agent gave their details: the listing, then who to
 *  call (name and brokerage, license and phone), their last line and their
 *  headshot or logo, held a second longer so it can be read. */
export type EndCard = { name: string; place: string; lines: string[]; cta: string; photo: string | null; seconds: number; /** a photo (a headshot) keeps the card dark; a logo gives it the logo's colour */ plain: boolean }
export function endCard(facts: Pick<Facts, 'address' | 'price' | 'beds' | 'baths'>, card: AgentCard | null): EndCard {
  const base = endCardFor(facts)
  if (!hasCard(card)) return { ...base, lines: [], cta: '', photo: null, seconds: 2, plain: false }
  const lines = [[card.name, card.brokerage].filter(Boolean).join(' · '), [card.license, card.phone].filter(Boolean).join(' · ')].filter(Boolean)
  return { ...base, lines, cta: card.cta, photo: card.photo, seconds: 3, plain: !card.photo || !card.photo.startsWith('data:image/png') }
}

/** What the agent changed on a script, by shot number (from 0): the line
 *  they say, the words on screen, or both. A shot not here is as written. */
export type LineEdits = Record<string, { line?: string; text?: string }>

/** Read stored edits, dropping anything that is not a shot of this script. */
export function cleanEdits(raw: unknown, shots: number): LineEdits {
  const out: LineEdits = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = Number(k)
    if (!Number.isInteger(i) || i < 0 || i >= shots || !v || typeof v !== 'object') continue
    const e = v as { line?: unknown; text?: unknown }
    const kept: { line?: string; text?: string } = {}
    if (typeof e.line === 'string' && e.line.trim()) kept.line = e.line.trim()
    if (typeof e.text === 'string' && e.text.trim()) kept.text = e.text.trim()
    if (kept.line || kept.text) out[String(i)] = kept
  }
  return out
}

export function cleanLocks(raw: unknown, shots: number): number[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < shots))].sort((a, b) => a - b)
}

/** The script as the agent left it: their own lines in place of the written
 *  ones. A shot whose spoken line changed loses its "how to say it" note,
 *  which was written for the old words. */
export function withEdits(script: Script, edits: LineEdits): Script {
  return {
    shots: script.shots.map((s, i): ScriptShot => {
      const e = edits[String(i)]
      if (!e) return s
      const { how, ...rest } = s
      const changed = e.line !== undefined && e.line !== s.line
      return { ...rest, ...(e.line !== undefined ? { line: e.line } : {}), ...(e.text !== undefined ? { text: e.text } : {}), ...(how && !changed ? { how } : {}) }
    }),
  }
}

/** A video's name in My creations and on the saved file: the street address
 *  and the video ("12 Oak St · Quick reveal"). */
export function videoTitle(address: string, shoot: ShootKey): string {
  const street = address.split(',')[0]!.trim()
  return [street, shootByKey(shoot)?.name].filter(Boolean).join(' · ').slice(0, 120)
}
