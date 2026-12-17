// Feature flags (Nov 5 2026). Each slice merged dark behind one of these.
// Nov 6 2026: every flag is live (Toasts launched Nov 6 after Candy's
// end-to-end test), so each is ON unless the server sets
// SHUTAP_FLAG_<NAME>=0 (a kill switch; never a VITE_ variable: flags are
// read on the server and handed to the page).
//   realtors — Shutap for Realtors (paste a listing, get the kit)
//   ondemand — AI on demand: editable lines, "funnier" per line, locks
//   newnav   — the restructured site: products menu, /bits, /for/*, one pricing page
//   toasts   — Shutap Toasts (the form → the speech; admins see it while dark)
//   smallbusiness — Shutap for small business (/smallbusiness: one thing that
//              happened → a skit → 3 clips → one video). Nov 21 2026: DARK. It
//              stays off until the server sets SHUTAP_FLAG_SMALLBUSINESS=1,
//              after Candy's end-to-end test.
//   realtorsvideo — the new Shutap for Realtors (Dec 5 2026, brief approved by
//              Candy: paste a listing → check the facts → a script from that
//              listing → film it shot by shot → one video). Dec 6 2026 (Candy:
//              "just go live on /realtors now I will test live"): OPEN. It is
//              /realtors. SHUTAP_FLAG_REALTORSVIDEO=0 switches /realtors back
//              to the kit page. Kits already made still open (/realtors?kit=…),
//              and the kit page itself is at /realtors?view=kit.
//   quickshoot — the shorter first video for /smallbusiness and /realtors
//              (Dec 16 2026, Candy: "build slice 0"): after confirming the
//              business or the listing, "Shoot now" on defaults or
//              "Customize first". DARK: off for everyone but admins until
//              the server sets SHUTAP_FLAG_QUICKSHOOT=1. Slice 0 adds the
//              switch and the counting only; no screen reads it yet.
export const FLAGS = ['realtors', 'ondemand', 'newnav', 'toasts', 'smallbusiness', 'realtorsvideo', 'quickshoot'] as const
export type Flag = (typeof FLAGS)[number]
export type Flags = Record<Flag, boolean>

/** Flags that are off until the server turns them on. */
// Nov 21 2026 (Candy: "open it"): small business is open to everyone;
// SHUTAP_FLAG_SMALLBUSINESS=0 switches it off again.
// Dec 5 2026: the realtor video product was built dark; Dec 6 2026 it opened.
// Dec 16 2026: quickshoot was built dark. Candy switched it on for everyone the same night; SHUTAP_FLAG_QUICKSHOOT=0 switches it off again.
const DEFAULT_OFF: readonly Flag[] = []

/** What the page assumes before the server answers. */
export const NO_FLAGS: Flags = { realtors: true, ondemand: true, newnav: true, toasts: true, smallbusiness: true, realtorsvideo: true, quickshoot: true }

/** Server only: the flags as the environment sets them. A live flag is on
 *  unless =0; a dark one is off unless =1 (or true). */
export function readFlags(env: Record<string, string | undefined> = process.env): Flags {
  const out = { ...NO_FLAGS }
  for (const f of FLAGS) {
    const v = env[`SHUTAP_FLAG_${f.toUpperCase()}`]
    out[f] = DEFAULT_OFF.includes(f) ? v === '1' || v === 'true' : v !== '0'
  }
  return out
}
