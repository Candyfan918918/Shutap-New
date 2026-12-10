// Shutap for Realtors, the video product: the sample listing (Candy, Dec 10
// 2026: "many realtors land with phone on /realtors but don't have a link
// handy or ready to shoot at that time, give me a link there so they can go
// through the product just for try it out. try is not count as 1 video out
// of 3 using the demo link").
//
// A real listing: 110 N Elm Dr, Beverly Hills, read from its Zillow page on
// Dec 10 2026 (listed Nov 3 2026, active). Every value below is on that page;
// its description is not quoted, the chips are its facts in a few words.
// Nothing is fetched: a tap on "Try a sample listing" gets this sheet at once,
// with no read counted.
//
// What makes it a try, on the server (realtors-video.functions.ts): a listing
// saved with SAMPLE_LINK as its link keeps these facts whatever is typed over
// them, its scripts are written past the plan's video limit (the fair-use
// scripts-a-day number still holds), and its video is stored with the tier
// SAMPLE_TIER, which the plan's video count leaves out. Its end card shows
// this address and price, so a try is no use as a video of another home.
//
// A listing sells. When this one is no longer for sale, change it here.
import { EMPTY_FACTS, type Facts } from './facts'

export const SAMPLE_LINK = 'https://www.zillow.com/homedetails/110-N-Elm-Dr-Beverly-Hills-CA-90210/20520621_zpid/'
export const SAMPLE_HOST = 'zillow.com'
/** The tier a sample video is stored with: not counted against any plan. */
export const SAMPLE_TIER = 'sample'

export const SAMPLE_FACTS: Facts = {
  ...EMPTY_FACTS,
  address: '110 N Elm Dr, Beverly Hills, CA 90210',
  price: '$3,895,000',
  beds: '4',
  baths: '3.5',
  home: '2,965 sq ft',
  lot: '7,501 sq ft',
  year: '1930',
  type: 'Single-family',
  hoa: 'None',
  parking: '2-car attached garage, 4 uncovered',
  city: 'Beverly Hills',
  neighborhood: 'North Doheny',
  schools: 'Horace Mann Elementary, Beverly Vista, Beverly Hills High',
}
export const SAMPLE_DETAILS: string[] = ['Mediterranean, two stories', 'Remodel or rebuild', 'Concept plans for 6,700 sq ft', 'Separate dining room', 'Family room to backyard', 'Primary suite with patio', 'City and mountain views']

/** Is this the sample listing's link? Compared without www, query or a trailing slash. */
export function isSampleUrl(url: string | null | undefined): boolean {
  if (!url) return false
  const norm = (u: string) => { try { const x = new URL(u.trim()); return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).toLowerCase() } catch { return '' } }
  const n = norm(url)
  return !!n && n === norm(SAMPLE_LINK)
}

/** What the screens say about a try. */
export const SAMPLE_WORDS = {
  try: 'No listing handy? Try a sample',
  sheet: 'A sample listing to try Shutap. Its facts stay as they are, and its videos don’t use your free videos.',
  left: 'Sample listing: this video doesn’t count',
} as const
