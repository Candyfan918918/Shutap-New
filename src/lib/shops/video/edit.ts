// Editing a video shot by shot (Dec 14 2026, after a cafe owner tested the
// product): each shot can be cut at its start and end, deleted and filmed
// again, and the words can be moved, resized or turned off. Pure (no DOM), so
// it is tested here; the joiner (compose.ts) and the editor screens use it.
//
// Used by both /smallbusiness and /realtors.

/** Seconds cut off a shot's start and its end. */
export type Cut = { start: number; end: number }
export const NO_CUT: Cut = { start: 0, end: 0 }
/** A cut moves half a second at a time, and a shot keeps at least 2 seconds
 *  (the same floor filming has: a shot is never under two seconds). */
export const CUT_STEP = 0.5
export const MIN_SHOT_SECONDS = 2

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const snap = (v: number) => Math.round(v / CUT_STEP) * CUT_STEP

/** How long the shot runs once it is cut. */
export function keptSeconds(total: number, cut: Cut | null | undefined): number {
  if (!cut) return total
  return Math.max(0, total - cut.start - cut.end)
}

/** Move one end of the cut to `seconds` (seconds cut off that end), snapped
 *  to the step and held so the shot keeps its floor. A shot at or under the
 *  floor cannot be cut. */
export function moveCut(cut: Cut, total: number, side: 'start' | 'end', seconds: number): Cut {
  const room = Math.max(0, Math.floor((total - MIN_SHOT_SECONDS) / CUT_STEP) * CUT_STEP)
  if (side === 'start') return { start: clamp(snap(seconds), 0, Math.max(0, room - cut.end)), end: cut.end }
  return { start: cut.start, end: clamp(snap(seconds), 0, Math.max(0, room - cut.start)) }
}

/** A cut made safe for a clip of `total` seconds (the joiner trusts nothing
 *  it is handed): never negative, never the whole clip. */
export function safeCut(cut: Cut | null | undefined, total: number): Cut {
  if (!cut || !(total > 0)) return NO_CUT
  const start = clamp(cut.start || 0, 0, Math.max(0, total - 0.5))
  const end = clamp(cut.end || 0, 0, Math.max(0, total - start - 0.5))
  return { start, end }
}

/** Where the words sit and how big they are. `x` and `y` are the centre of
 *  the words as a share of the frame; `scale` 1 is the starting size. */
export type Place = { x: number; y: number; scale: number }
export const DEFAULT_PLACE: Place = { x: 0.5, y: 0.72, scale: 1 }
/** The starting size is half of what the words were before Dec 14 2026
 *  (Candy: "default 1/2 of today's size"). */
export const WORDS_BASE = 0.5
export const SCALE_MIN = 0.5
export const SCALE_MAX = 2.6

export function clampPlace(p: Place): Place {
  return { x: clamp(p.x, 0.2, 0.8), y: clamp(p.y, 0.08, 0.92), scale: clamp(p.scale, SCALE_MIN, SCALE_MAX) }
}

/** The words on the whole video: on or off, one place for every shot or a
 *  place of its own for some shots. */
export type Words = { off: boolean; same: boolean; all: Place; per: (Place | null)[] }
export const DEFAULT_WORDS: Words = { off: false, same: true, all: DEFAULT_PLACE, per: [] }

export function placeFor(words: Words | null | undefined, shot: number): Place {
  if (!words) return DEFAULT_PLACE
  return (!words.same && words.per[shot]) || words.all
}

/** Put the words of shot `shot` at `place`: on every shot when they share
 *  one place, on this shot alone when they do not. */
export function placeWords(words: Words, shot: number, place: Place): Words {
  const at = clampPlace(place)
  if (words.same) return { ...words, all: at }
  const per = words.per.slice()
  while (per.length <= shot) per.push(null)
  per[shot] = at
  return { ...words, per }
}

/** Switch between one place for every shot and a place per shot. Going back
 *  to one place takes it from the shot on screen and drops the others. */
export function shareWords(words: Words, same: boolean, shot: number): Words {
  if (same === words.same) return words
  return same ? { ...words, same: true, all: placeFor(words, shot), per: [] } : { ...words, same: false }
}

/** The first shot not filmed yet (a deleted shot leaves a gap), or -1. */
export function firstMissing(clips: readonly unknown[]): number {
  return clips.findIndex((c) => !c)
}

/** Read the remembered words (this phone's storage); anything odd gives the default. */
export function readWords(raw: string | null | undefined): Words {
  try {
    const v = JSON.parse(raw ?? '') as Partial<Words> | null
    const a = v?.all
    if (!v || !a || ![a.x, a.y, a.scale].every((n) => typeof n === 'number' && Number.isFinite(n))) return DEFAULT_WORDS
    // only the shared place and on/off are remembered: a place for one shot belongs to one video
    return { off: v.off === true, same: true, all: clampPlace(a as Place), per: [] }
  } catch { return DEFAULT_WORDS }
}
