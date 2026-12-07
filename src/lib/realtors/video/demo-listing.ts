// Shutap for Realtors, the video product: the listing the demo on the page
// uses (Candy, Dec 6 2026: "use a real zillow or redfin link with
// corresponding real listing data for the demo").
//
// A real listing: 601 Palmer Ln, Menlo Park, read from its Redfin page on
// Dec 6 2026 (listed Dec 4 2026). Every value below is on that page. Nothing
// is taken from its photos, and its description is not quoted: the chips are
// the facts it states, in a few words each.
//
// Not on the sheet, so never said: a garage, a yard, a neighborhood. The
// demo tour unticks Backyard and Garage for that reason.
//
// The two scripts were written by hand for the demo, to the product's own
// rules, and the test beside this file runs them through the product's own
// checks. They are not a model's output and the page says so (RV_DEMO_NOTE).
//
// A listing sells. When this one is no longer for sale, change the listing
// here (one file) or the note's wording.
import { EMPTY_FACTS, type Facts } from './facts'
import { shotPlan, type Script, type ScriptAsk, type ScriptShot, type Sheet } from './script'
import type { RoomKey } from './shoots'

export const DEMO_LINK = 'https://www.redfin.com/CA/Menlo-Park/601-Palmer-Ln-94025/home/1667779'
export const DEMO_HOST = 'redfin.com'
/** The day the listing was read, for the note under the demo. */
export const DEMO_READ = 'Dec 6, 2026'
export const DEMO_PLACE = '601 Palmer Ln, Menlo Park'

export const DEMO_FACTS: Facts = {
  ...EMPTY_FACTS,
  address: '601 Palmer Ln',
  price: '$1,999,888',
  beds: '4',
  baths: '3',
  home: '1,560 sq ft',
  lot: '4,057 sq ft',
  year: '1951',
  type: 'Single-family',
  parking: '2 spaces',
  city: 'Menlo Park',
  schools: 'Menlo-Atherton High School',
}
export const DEMO_SHEET: Sheet = {
  facts: DEMO_FACTS,
  details: ['Fully renovated in 2026', 'Arched doorways', 'Wide-plank floors', 'Recessed lighting', 'Shaker cabinets', 'Waterfall-edge counters', 'Gas range', 'Beverage fridge', 'New primary suite upstairs', 'Three remodeled bathrooms', 'Brand-new roof'],
  must_say: [],
  never_say: [],
}

/** The rooms ticked for the demo tour: the ones the listing says something about. */
export const DEMO_ROOMS: RoomKey[] = ['front', 'living', 'kitchen', 'primary', 'baths']
export const DEMO_TOUR_ASK: ScriptAsk = { shoot: 'tour', tone: 'funny', length: 60, camera: 'me', rooms: DEMO_ROOMS, story: '', open_house: '' }
export const DEMO_RUNDOWN_ASK: ScriptAsk = { shoot: 'rundown', tone: 'funny', length: 60, camera: 'me', rooms: [], story: '', open_house: '' }

type Words = Pick<ScriptShot, 'move' | 'line' | 'text' | 'how'> & { room?: string }
/** The product's own shot list for the ask (rooms and seconds), with the demo's words on it. */
function scriptOf(ask: ScriptAsk, words: Words[]): Script {
  const plan = shotPlan(ask, DEMO_FACTS.type)
  if (plan.length !== words.length) throw new Error(`the demo script has ${words.length} shots and the product plans ${plan.length}`)
  return { shots: plan.map((p, i) => ({ room: p.room ?? words[i]!.room ?? 'Living room', seconds: p.seconds, move: words[i]!.move, line: words[i]!.line, text: words[i]!.text, how: words[i]!.how })) }
}

/** The tour: 60 seconds, Funny, "Me and the property". */
export const DEMO_TOUR: Script = scriptOf(DEMO_TOUR_ASK, [
  { move: 'Front camera. Stand at the front door and say the line to the lens.', line: 'Welcome to 601 Palmer Lane in Menlo Park. Built in 1951, fully renovated in 2026. It has had more work done than my headshot.', text: '601 Palmer Lane', how: 'Say the years plainly. Smile on the last line and stop.' },
  { move: 'Walk through the arched doorway into the living room. Tilt down to the floor at the end.', line: 'Arched doorways and wide-plank floors. I walked through this arch four times for this video. It holds up.', text: 'Arched doorways', how: 'Deadpan. Keep walking while you talk.' },
  { move: 'Start on the gas range, then follow the counter to its waterfall edge.', line: 'Shaker cabinets, a gas range and waterfall-edge counters. There is a beverage fridge. My sparkling water has never felt so seen.', text: 'The kitchen', how: 'List the three like a menu. Pause before the fridge.' },
  { move: 'Film from the doorway, then turn slowly toward the bathroom door.', line: 'Upstairs, a new primary suite with its own bathroom and its own closet. I opened both doors. For research.', text: 'New primary suite', how: 'Lower your voice a little, like the room asks for it.' },
  { move: 'Lights on. One slow move across the vanity, from the side.', line: 'Three bathrooms, and all three are remodeled. Four bedrooms, three bathrooms. I did the math on mornings. It works.', text: '3 remodeled bathrooms', how: 'Count on your fingers if you are in the shot.' },
  { move: 'Front camera. Back out front, with the whole home behind you.', line: '601 Palmer Lane. Four bedrooms, three bathrooms, $1,999,888. Yes, I practiced saying that price. Call or text me to see it.', text: '$1,999,888 · 4 bd, 3 ba', how: 'Say the price slowly, digit by digit. Then smile.' },
])

/** The full rundown: three takes read off the teleprompter. */
export const DEMO_RUNDOWN: Script = scriptOf(DEMO_RUNDOWN_ASK, [
  { room: 'Front door', move: 'Front camera. Hold the phone at eye level and read to the lens.', line: 'Just listed: 601 Palmer Lane in Menlo Park, at $1,999,888. Yes, I say every digit. I practiced in the car. Four bedrooms and three full bathrooms, so nobody waits in the hallway holding a towel. It is a single-family home, and this week it is all I talk about.', text: 'Just listed', how: 'Read at the pace the words move. Look up on the price.' },
  { room: 'Living room', move: 'Front camera. Stand in the living room with the arch behind you.', line: 'Inside: 1,560 square feet, built in 1951 and fully renovated in 2026. Arched doorways, wide-plank floors and recessed lighting. The kitchen has Shaker cabinets, a gas range, waterfall-edge counters and a beverage fridge. All three bathrooms are remodeled, and the new primary suite is upstairs.', text: 'Renovated in 2026', how: 'One breath for each sentence. No rush.' },
  { room: 'Front door', move: 'Front camera. Back out front, with the whole home behind you.', line: 'Outside: a 4,057 square foot lot and parking for two. The roof is brand new, which is one less thing to ask me about. The listing names Menlo-Atherton High School. To see 601 Palmer Lane, call or text me. I answer faster than I cook.', text: '$1,999,888 · 4 bd, 3 ba', how: 'Slow down for the last line and smile.' },
])
