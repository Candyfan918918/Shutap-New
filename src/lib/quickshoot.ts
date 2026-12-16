// The shorter first video (Dec 16 2026, slice 0). After an owner confirms
// their business, or an agent confirms the listing, one choice: "Shoot now"
// on defaults (the camera opens with the lines and directions on screen) or
// "Customize first" (one menu; tap only what you want to change).
// Design: the canvas "Shutap: shorter first video" Candy reviewed Dec 16.
//
// Slice 0 is the switch and the counting only. No screen reads this yet, so
// with the `quickshoot` flag off (it is) nothing on the site changes.
// Pure: no server, no browser.
import type { Flags } from './flags'
import type { FunnelEvent } from './shops/funnel'

export type QuickProduct = 'smallbusiness' | 'realtors'
export type QuickChoice = 'shoot' | 'customize'

/** Who sees the new first run: everyone once the flag is on, admins before. */
export function quickShootSeen(flags: Pick<Flags, 'quickshoot'> | null | undefined, isAdmin: boolean): boolean {
  return !!flags?.quickshoot || isAdmin
}

/** Every new tap has one event name per product. The later slices fire
 *  these; the admin pages and PostHog count them.
 *    choice    { choice: 'shoot' | 'customize' }  the two buttons on the confirm screen
 *    row       { row }                            a row of the Customize menu opened
 *    change    { row, to }                        a setting in the menu changed
 *    lineSheet { shot, how: 'open' | 'another' | 'edit' }  "Change this line" on the camera
 *    flip      { to }                             the camera flipped (fired today already) */
export const QUICK_EVENTS: Record<QuickProduct, { choice: string; row: string; change: string; lineSheet: string; flip: string }> = {
  smallbusiness: { choice: 'sb_quick_choice', row: 'sb_custom_row', change: 'sb_custom_change', lineSheet: 'sb_line_sheet', flip: 'sb_flip' },
  realtors: { choice: 'rv_quick_choice', row: 'rv_custom_row', change: 'rv_custom_change', lineSheet: 'rv_line_sheet', flip: 'rv_flip' },
}

type Tally = { what: string; n: number }[]
export type QuickReport = {
  /** taps on "Yes. Shoot now" / "Yes. Customize first" */
  shoot_now: number
  customize: number
  /** distinct people who tapped each */
  shoot_now_people: number
  customize_people: number
  /** Customize menu: which rows were opened, and which settings were changed */
  rows: Tally
  changes: Tally
  /** "Change this line" on the camera: opened, and a line actually changed */
  line_sheet_opened: number
  line_changed: number
  flips: number
}

function tallyBy(events: FunnelEvent[], name: string, by: string): Tally {
  const m = new Map<string, number>()
  for (const e of events) if (e.name === name) { const k = String(e.properties?.[by] ?? 'unknown'); m.set(k, (m.get(k) ?? 0) + 1) }
  return [...m.entries()].map(([what, n]) => ({ what, n })).sort((a, b) => b.n - a.n)
}

/** Counts for the admin page. `events` are real users' events only (the
 *  admin functions leave admins, their browsers and smoke tests out first). */
export function quickReport(events: FunnelEvent[], product: QuickProduct): QuickReport {
  const n = QUICK_EVENTS[product]
  const picks = events.filter((e) => e.name === n.choice)
  const of = (c: QuickChoice) => picks.filter((e) => e.properties?.['choice'] === c)
  const sheet = events.filter((e) => e.name === n.lineSheet)
  return {
    shoot_now: of('shoot').length,
    customize: of('customize').length,
    shoot_now_people: new Set(of('shoot').map((e) => e.who)).size,
    customize_people: new Set(of('customize').map((e) => e.who)).size,
    rows: tallyBy(events, n.row, 'row'),
    changes: tallyBy(events, n.change, 'row'),
    line_sheet_opened: sheet.filter((e) => e.properties?.['how'] === 'open').length,
    line_changed: sheet.filter((e) => e.properties?.['how'] === 'another' || e.properties?.['how'] === 'edit').length,
    flips: events.filter((e) => e.name === n.flip).length,
  }
}
