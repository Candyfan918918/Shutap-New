// Shutap for Realtors, the video product (Dec 5 2026, approved by Candy): the
// choices an agent makes and the small rules behind the screens, in one
// place. Pure and safe in the browser: no secrets, no server calls.
//
// The brief: claude/realtors/realtors-build-brief.md in the Project.
// An agent pastes a listing link, checks the facts, picks a video for the
// listing's status, a tone and who is on camera, gets a script written from
// that listing, films it shot by shot on their phone and saves one vertical
// video. Filmed by the agent; Shutap makes no AI video and never uses the
// listing's photos.
//
// Dark behind the `realtorsvideo` flag. The kit (listing.ts, kit.server.ts)
// stays live until the switch-over and shares nothing with this file.
import type { EntitlementKind } from '../../entitlements'

/** Where the listing is in its sale. Pending and sold have nothing to film. */
export const STATUSES = [
  { key: 'listed', name: 'Just listed' },
  { key: 'open', name: 'Open house' },
  { key: 'price', name: 'Price changed' },
] as const
export type SaleStatus = (typeof STATUSES)[number]['key']
export const STATUS_KEYS = STATUSES.map((s) => s.key) as [SaleStatus, ...SaleStatus[]]

/** Video lengths in seconds. Vertical only. */
export const LENGTHS = [15, 30, 60] as const
export type Length = (typeof LENGTHS)[number]

/** The videos, by status. `lengths[0]` is the default; the rest are offered.
 *  Based on about 70 real agent videos checked on TikTok and Instagram on
 *  Dec 5 2026 (reveals 8 to 16 s, open-house clips 5 to 20, tours 20 to 65). */
export const SHOOTS = [
  { key: 'reveal', status: 'listed', name: 'Quick reveal', lengths: [15, 30] },
  { key: 'tour', status: 'listed', name: 'The tour', lengths: [60, 30] },
  { key: 'neighborhood', status: 'listed', name: 'Neighborhood and schools', lengths: [30, 15] },
  // Dec 5 2026 (Candy: "teleprompter to tell the detailed listing information
  // with jokes"; "build the rundown"): the eighth video. The agent reads the
  // whole fact sheet off a scrolling teleprompter, in three takes.
  { key: 'rundown', status: 'listed', name: 'The full rundown', lengths: [60] },
  { key: 'invite', status: 'open', name: 'The invite', lengths: [15, 30] },
  { key: 'moment', status: 'open', name: 'Open-house moment', lengths: [15] },
  { key: 'doors', status: 'open', name: 'Doors are open', lengths: [15] },
  { key: 'alert', status: 'price', name: 'Price alert', lengths: [15, 30] },
] as const satisfies readonly { key: string; status: SaleStatus; name: string; lengths: readonly Length[] }[]
export type Shoot = (typeof SHOOTS)[number]
export type ShootKey = Shoot['key']
export const SHOOT_KEYS = SHOOTS.map((s) => s.key) as [ShootKey, ...ShootKey[]]

/** Three tones. Each has its own script structure, never the same script
 *  with different adjectives. Picked per video. */
export const TONES = [
  { key: 'funny', name: 'Funny' },
  { key: 'trust', name: 'Trustworthy' },
  { key: 'luxury', name: 'Luxury' },
] as const
export type VideoTone = (typeof TONES)[number]['key']
export const TONE_KEYS = TONES.map((t) => t.key) as [VideoTone, ...VideoTone[]]

/** Who is on camera. Showing a face is optional; the script follows the choice. */
export const CAMERAS = [
  { key: 'me', name: 'Me and the property', recommended: true },
  { key: 'voice', name: 'Property only, my voiceover', recommended: false },
  { key: 'text', name: 'Property only, no voice', recommended: false },
] as const
export type VideoCamera = (typeof CAMERAS)[number]['key']
export const CAMERA_KEYS = CAMERAS.map((c) => c.key) as [VideoCamera, ...VideoCamera[]]

/** The rooms the tour can film, in walking order. All ticked by default. */
export const ROOMS = [
  { key: 'front', name: 'Front door' },
  { key: 'living', name: 'Living room' },
  { key: 'kitchen', name: 'Kitchen' },
  { key: 'primary', name: 'Primary bedroom' },
  { key: 'baths', name: 'Bathrooms' },
  { key: 'yard', name: 'Backyard' },
  { key: 'garage', name: 'Garage' },
] as const
export type RoomKey = (typeof ROOMS)[number]['key']
export const ROOM_KEYS = ROOMS.map((r) => r.key) as [RoomKey, ...RoomKey[]]

/** The full rundown is three takes of about 20 seconds: a stumble costs one
 *  take to redo, not the whole minute. */
export const RUNDOWN_TAKES = 3

/** What one piece of a video is called: the rundown is filmed in takes (the
 *  agent talking, reading the teleprompter), every other video in shots. */
export function unitFor(shoot: ShootKey | undefined): 'take' | 'shot' {
  return shoot === 'rundown' ? 'take' : 'shot'
}

/** Who can be on camera for a video. The rundown is read aloud, so "no
 *  voice" is not offered for it. */
export function cameraAllowed(shoot: ShootKey, camera: VideoCamera): boolean {
  return !(shoot === 'rundown' && camera === 'text')
}

/** A 30-second tour films the first four ticked rooms, then the closing shot. */
export const TOUR_30_ROOMS = 4

/** One count across products (Candy, Dec 5 2026): a realtor video is counted
 *  as the same kind as a small-business video, so the 3 free videos and
 *  Basic's 1 a day are shared. Both live in `shop_videos`. */
export const VIDEO_COUNT_KIND: EntitlementKind = 'shopvideo'

export function shootsFor(status: SaleStatus): Shoot[] {
  return SHOOTS.filter((s) => s.status === status)
}

export function shootByKey(key: string): Shoot | null {
  return SHOOTS.find((s) => s.key === key) ?? null
}

export function defaultLength(shoot: ShootKey): Length {
  return shootByKey(shoot)!.lengths[0]
}

export function lengthAllowed(shoot: ShootKey, length: number): length is Length {
  return (shootByKey(shoot)!.lengths as readonly number[]).includes(length)
}

/** The rooms a tour films: the ticked ones in walking order, capped at four
 *  for a 30-second tour. Unknown keys are dropped. */
export function tourRooms(ticked: readonly string[], length: Length): RoomKey[] {
  const on = ROOM_KEYS.filter((k) => ticked.includes(k))
  return length === 30 ? on.slice(0, TOUR_30_ROOMS) : on
}

/** How many shots a video has (Candy, Dec 5 2026): 15 seconds is 3 shots,
 *  30 seconds is 5, and a tour has one for every room filmed plus a closing
 *  shot (8 with all seven rooms). A tour films at least one room. */
export function shotCount(shoot: ShootKey, length: Length, ticked: readonly string[] = ROOM_KEYS): number {
  if (shoot === 'tour') return Math.max(1, tourRooms(ticked, length).length) + 1
  if (shoot === 'rundown') return RUNDOWN_TAKES
  return length === 30 ? 5 : 3
}

/** Seconds for each shot, shared evenly. Never under 2. */
export function secondsPerShot(length: Length, shots: number): number {
  return Math.max(2, Math.round(length / Math.max(1, shots)))
}

/** The label on every video card and every length button, so the difference
 *  between lengths is marked in the product: "15 sec · 3 shots". */
export function lengthLabel(shoot: ShootKey, length: Length, ticked: readonly string[] = ROOM_KEYS): string {
  return `${length} sec · ${shotCount(shoot, length, ticked)} ${unitFor(shoot)}s`
}

/** What kind of property the sheet's "Type" names, for the shot list
 *  (slice 2): a condo has a building and no yard of its own, land has no
 *  rooms. Anything else films as a house. */
export type PropertyKind = 'house' | 'condo' | 'land'
export function propertyKind(type: string): PropertyKind {
  if (/\b(land|lot|acreage|acres)\b/i.test(type) && !/\b(home|house|condo|town)/i.test(type)) return 'land'
  if (/\b(condo|co-?op|apartment|loft|flat)\b/i.test(type)) return 'condo'
  return 'house'
}

/** The rooms a tour can film for this kind of property, in walking order. */
export function roomsFor(kind: PropertyKind): RoomKey[] {
  return kind === 'land' ? ['front', 'yard'] : [...ROOM_KEYS]
}

/** What a room is called on the script and the filming screen. */
export function roomName(key: RoomKey, kind: PropertyKind = 'house'): string {
  if (kind === 'condo') {
    if (key === 'front') return 'Building entrance'
    if (key === 'yard') return 'Balcony or patio'
    if (key === 'garage') return 'Parking'
  }
  if (kind === 'land') {
    if (key === 'front') return 'The road in'
    if (key === 'yard') return 'The land'
  }
  return ROOMS.find((r) => r.key === key)!.name
}
