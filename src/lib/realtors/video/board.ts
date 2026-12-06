// Shutap for Realtors, the video product (Dec 6 2026, slice 5): the listing
// board. Pure and safe in the browser: what the board shows for each video
// of a listing, and what a fresh read of the listing's page changed.
//
// The board is the returning agent's first screen: the listing, its status,
// the videos for that status (made, a script waiting, or next), where the
// plan stands, and "Refresh facts", which reads the link again.
import { DETAILS_MAX, FACT_FIELDS, type FactKey, type Facts } from './facts'
import { SHOOTS, shootsFor, type SaleStatus, type ShootKey, type VideoTone } from './shoots'

/** A video made for this listing. */
export type MadeVideo = { shoot: ShootKey; tone: VideoTone; day: string }
/** A script written for this listing whose video has not been made. */
export type WaitingScript = { id: string; shoot: ShootKey; tone: VideoTone; day: string }

export type BoardRow = {
  shoot: ShootKey
  name: string
  /** 'made': a video exists; 'script': a script is waiting to be filmed; 'next': nothing yet */
  state: 'made' | 'script' | 'next'
  /** "Made today", "Made Dec 5", "Script ready" or "Next" */
  tag: string
  /** the script to open, when one is waiting */
  script_id: string | null
  /** how many videos of this kind were made for the listing */
  made: number
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "today", "Dec 5": a Pacific day (YYYY-MM-DD) as the board says it. */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'today'
  const [, m, d] = day.split('-').map(Number)
  return m && d && MONTHS[m - 1] ? `${MONTHS[m - 1]} ${d}` : day
}

/** The board's rows for one status: every video of that status, in the
 *  order the product lists them. A video made beats a script waiting. */
export function boardRows(status: SaleStatus, made: readonly MadeVideo[], waiting: readonly WaitingScript[], today: string): BoardRow[] {
  return shootsFor(status).map((s) => {
    const mine = made.filter((v) => v.shoot === s.key).sort((a, b) => (a.day < b.day ? 1 : -1))
    const script = waiting.find((w) => w.shoot === s.key) ?? null
    if (mine.length) return { shoot: s.key, name: s.name, state: 'made', tag: `Made ${dayLabel(mine[0]!.day, today)}`, script_id: script?.id ?? null, made: mine.length }
    if (script) return { shoot: s.key, name: s.name, state: 'script', tag: 'Script ready', script_id: script.id, made: 0 }
    return { shoot: s.key, name: s.name, state: 'next', tag: 'Next', script_id: null, made: 0 }
  })
}

/** Videos made for this listing under its other statuses, by name: the
 *  board mentions them so nothing made seems lost when the status changes. */
export function madeElsewhere(status: SaleStatus, made: readonly MadeVideo[]): string[] {
  const here = new Set<string>(shootsFor(status).map((s) => s.key))
  return SHOOTS.filter((s) => !here.has(s.key) && made.some((v) => v.shoot === s.key)).map((s) => s.name)
}

export type FactChange = { key: FactKey; label: string; from: string; to: string }

const same = (a: string, b: string) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()

/** What a fresh read of the listing's page changed. A fact the page no
 *  longer gives is not a change: what the agent has stays (they may have
 *  typed it themselves). */
export function factChanges(old: Facts, fresh: Partial<Facts>): FactChange[] {
  const out: FactChange[] = []
  for (const f of FACT_FIELDS) {
    const to = (fresh[f.key] ?? '').trim()
    if (to && !same(old[f.key], to)) out.push({ key: f.key, label: f.label, from: old[f.key].trim(), to })
  }
  return out
}

/** The sheet after "Refresh facts", for the agent to check: the page's
 *  values where it gives one, the agent's own where it does not; the
 *  details they kept, then any the listing's words now back. Nothing is
 *  saved until they tap "Yes, that's it". */
export function mergeRefresh(old: { facts: Facts; details: string[] }, fresh: { facts: Partial<Facts>; details: string[] }): { facts: Facts; details: string[]; changes: FactChange[]; added: string[] } {
  const changes = factChanges(old.facts, fresh.facts)
  const facts = { ...old.facts }
  for (const c of changes) facts[c.key] = c.to
  const has = new Set(old.details.map((d) => d.toLowerCase()))
  const added = fresh.details.filter((d) => !has.has(d.toLowerCase())).slice(0, Math.max(0, DETAILS_MAX - old.details.length))
  return { facts, details: [...old.details, ...added], changes, added }
}

/** One line for the screen: "Price: $2,150,000 → $2,095,000 · Open house: Saturday 1 to 4". */
export function changesLine(changes: readonly FactChange[]): string {
  return changes.map((c) => (c.from ? `${c.label}: ${c.from} → ${c.to}` : `${c.label}: ${c.to}`)).join(' · ')
}
