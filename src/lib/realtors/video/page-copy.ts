// Shutap for Realtors, the video product (Dec 6 2026, slice 6): the words on
// the product page, for a phone and for a computer. The same headline and
// the same words on both (the brief, section 8); a phone folds the long
// sections. From the design Candy reviewed on Dec 5 2026, brought up to the
// product as built (eight videos, the teleprompter, the listing board).
//
// Rules for every line here:
// - Only what the product does today.
// - No user counts, testimonials, or promise of views, leads or inquiries.
// - Never "generator"; never say Shutap writes it for you: Shutap drafts,
//   the agent changes any line and films it.
// - Section headings are the questions agents type.
import { SHOP_VIDEO_CAPS } from '../../entitlements'
import { PLANS, usd } from '../../pricing'
import { KEEP_DAYS } from '../../shops/shop'
import { DEMO_PLACE, DEMO_READ } from './demo-listing'
import { SHOOTS, STATUSES } from './shoots'

/** Where the product lives: /realtors since Dec 6 2026 (it was built at /realtors/video, which now sends people here). */
export const RV_PAGE_PATH = '/realtors'
export const RV_TITLE = 'Listing Videos for Real Estate Agents, Filmed on Your Phone | Shutap'
// Dec 6 2026 (Candy: "we help to solve For realtors: real estate video ideas,
// open house video ideas, why my real estate videos get no views, real estate
// TikTok ideas, loan officer video ideas. add into about and faq and
// metatags"). The five searches are answered in RV_FAQ, named in RV_ABOUT,
// and carried in the description and the keywords below. Nothing here
// promises views: the "no views" answer says so.
export const RV_DESCRIPTION = `Real estate video ideas for every listing: just listed, open house and price change. Shutap drafts the script from your listing and guides each shot on your phone. First ${SHOP_VIDEO_CAPS.free} videos free.`
/** The searches this page answers, for the keywords tag. */
export const RV_KEYWORDS = ['real estate video ideas', 'open house video ideas', 'real estate TikTok ideas', 'why my real estate videos get no views', 'loan officer video ideas', 'listing video script', 'listing videos for real estate agents']

const BASIC = usd(PLANS.basic.amount)
const FREE = SHOP_VIDEO_CAPS.free

/** The headline: the category, the audience and the phone. */
export const RV_H1 = { lead: 'Listing videos for real estate agents,', rest: 'scripted from your listing and filmed on your phone.' }
/** One sentence that says what the product is. */
export const RV_DEFINITION = 'Shutap for Realtors reads your listing, drafts a short video script from its facts, and guides you shot by shot while you film it yourself.'
export const RV_FREE_LINE = `First ${FREE} videos free · No card`

/** The videos by status, as a sentence: "Just listed: Quick reveal, The tour, …". */
export const RV_VIDEOS_LINE = STATUSES.map((s) => `${s.name}: ${SHOOTS.filter((x) => x.status === s.key).map((x) => x.name).join(', ')}.`).join(' ')

const named = (status: 'listed' | 'open' | 'price') => SHOOTS.filter((x) => x.status === status)
const OPEN = named('open')

export const RV_HEADS = {
  how: { lead: 'How do I make', rest: 'a listing video on my phone?' },
  pains: { lead: 'Why is it so hard', rest: 'to post listing videos?' },
  real: { lead: 'Stay authentic:', rest: 'buyers see you and the real house' },
  funny: { lead: 'Be funny:', rest: 'for social media, agents’ top lead source' },
  gets: { lead: 'What do', rest: 'I get?' },
  demo: { lead: 'See', rest: 'how it looks' },
  cost: { lead: 'What does', rest: 'it cost?' },
  faq: { lead: 'Questions', rest: 'agents ask' },
}

export const RV_HOW_LEAD = 'Three steps. You don’t need to write a script, hire a videographer or learn an editing app.'
export const RV_STEPS: { title: string; body: string; short: string }[] = [
  { title: 'Paste your listing link', body: 'Shutap reads the address, price, beds, baths and details. You fix anything that is wrong. No link yet? Paste the listing text.', short: 'Shutap reads the facts. You fix anything that is wrong.' },
  { title: 'Get a script for this house', body: 'Pick the video, the tone and who is on camera. Change any line, or tap Funnier on the one you want changed.', short: 'Pick the video, the tone and who is on camera. Change any line.' },
  { title: 'Film it shot by shot', body: 'First a shot list and what to get ready. Then, on every shot: your line, how to say it, what to film and tips for that room. The full rundown scrolls like a teleprompter. The clips are joined on your phone into one video you save and post.', short: 'Your line, how to say it and what to film stay on screen. Save one finished video and post it.' },
]

// Dec 6 2026 (Candy: "I want /realtors be like /smallbusinesses to address
// painpoints of realtors and you can refer to momenzo and haus for pain
// points and shutap's uniqueness is to stay authentic and be funny for social
// media"). The page now leads with the problems agents have with video, then
// the two things that set Shutap apart: the agent films the real house
// (authentic), and the script can be funny (made for social media).
//
// The problems are the ones agents' own video tools name on their pages
// (momenzo.com and hausvideos.app, read Dec 6 2026): not knowing what to say
// or film, freezing on camera, editing, the cost and wait of a videographer,
// content that looks like everyone else's, posting once and stopping. They
// are written here in our own words; no line, number or claim of theirs is
// used. Each answer is something the product does today, and none promises
// views, leads or sales.
// Later the same day (Candy: "why some data the same as /smallbusiness? be
// more realtor and use graph or other visual tool, too wordy"): every number
// here is about real estate and from the National Association of REALTORS'
// own reports, read Dec 6 2026; nothing is borrowed from the small business
// page. The sections are drawn (icons, a comparison, two bar charts), with a
// few words each.
/** What sets Shutap apart, in three lines, beside the introduction. */
export const RV_POINTS: string[] = ['Stay authentic: you and the real house, never an AI avatar.', 'Be funny: a script in your own tone, made for social media.', 'Never stuck: your line and what to film, on every shot.']
export const RV_PAINS_LEAD = 'What stops agents, and what Shutap does about it.'
/** `icon` names a drawing in Info.tsx. */
export const RV_PAINS: { icon: string; pain: string; fix: string }[] = [
  { icon: 'say', pain: '“What do I say?”', fix: 'A script from this listing’s facts, on screen while you film.' },
  { icon: 'film', pain: '“What do I film?”', fix: 'A shot list, room by room, with directions.' },
  { icon: 'freeze', pain: '“I freeze on camera.”', fix: 'One short shot at a time. Redo any. Or stay behind the camera.' },
  { icon: 'same', pain: '“Mine look like everyone’s.”', fix: 'Funny, Trustworthy or Luxury, about this house.' },
  { icon: 'edit', pain: '“Editing eats my evening.”', fix: 'No editing. Your phone joins the clips.' },
  { icon: 'cost', pain: '“Videographers cost too much.”', fix: `Your phone, the same day. ${FREE} videos free, then ${BASIC} a month.` },
  { icon: 'once', pain: '“I post once, then nothing.”', fix: 'Videos for just listed, the open house and a price change.' },
  { icon: 'wrong', pain: '“What if I say it wrong?”', fix: 'Only facts you confirmed. Never who should buy.' },
]

/** Stay authentic: AI listing-video tools against Shutap. */
export const RV_REAL_SHORT = 'AI tools make a video nobody filmed. With Shutap, you film the real house.'
export const RV_VERSUS: { what: string; ai: string; us: string }[] = [
  { what: 'On screen', ai: 'An AI avatar', us: 'You, if you choose' },
  { what: 'The voice', ai: 'Made by AI', us: 'Yours' },
  { what: 'The house', ai: 'Photos set in motion', us: 'The real rooms' },
  { what: 'The facts', ai: 'Whatever the tool fills in', us: 'Only what you confirmed' },
  { what: 'AI’s job', ai: 'The whole video', us: 'The script. You film it' },
]
/** One real-estate rule on altered listing images (California), and what it means here. Not legal advice. */
export const RV_LAW = { tag: 'California, since Jan 1, 2026', body: 'Agents must disclose a digitally altered listing image (AB 723).', so: 'Shutap never changes how the home looks.' }

export type Bar = { label: string; n: number; us?: boolean }
/** NAR, 2025 REALTORS Technology Survey: the technology that brought agents the most quality leads. */
export const RV_CHART_LEADS: { title: string; bars: Bar[]; from: string } = {
  title: 'Agents’ top source of quality leads',
  bars: [{ label: 'Social media', n: 39, us: true }, { label: 'CRM', n: 23 }, { label: 'Local MLS', n: 17 }],
  from: 'NAR, 2025 REALTORS Technology Survey',
}
/** NAR, 2026 Profile of Home Buyers and Sellers, Exhibit 7-8: how agents marketed sellers' homes. */
export const RV_CHART_MARKETED: { title: string; bars: Bar[]; from: string } = {
  title: 'How agents marketed sellers’ homes',
  bars: [{ label: 'MLS', n: 86 }, { label: 'Yard sign', n: 70 }, { label: 'Open house', n: 62 }, { label: 'Agent’s website', n: 50 }, { label: 'Social media', n: 26, us: true }, { label: 'Virtual tours', n: 21 }, { label: 'Video sites', n: 6, us: true }],
  from: 'NAR, 2026 Profile of Home Buyers and Sellers',
}
/** The same report, Exhibit 3-2: buyers who used an online video site in their search. */
export const RV_BUYERS = { n: 45, what: 'of buyers used an online video site in their home search', from: 'NAR, 2026 Profile of Home Buyers and Sellers' }
export const RV_FUNNY_LEAD = 'Agents name social media first for leads. Few listings get a video there.'
export const RV_FUNNY_CHIPS: string[] = ['15, 30 or 60 seconds, vertical', 'The joke lands on the last line', 'About house hunting and you, never a person', 'Your own voice, no Shutap mark']
export const RV_FUNNY_NOTE = 'No tool can promise views or leads, and Shutap does not.'
export const RV_SOURCES_NOTE = 'The law is described in general terms and is not legal advice: ask your broker how your state’s advertising rules apply to your videos.'
export const RV_SOURCES: { name: string; href: string; date: string }[] = [
  { name: 'National Association of REALTORS, 2025 REALTORS Technology Survey', href: 'https://www.nar.realtor/research-and-statistics/research-reports/realtor-technology-report', date: 'surveyed July 2025; read Dec 6, 2026' },
  { name: 'National Association of REALTORS, 2026 Profile of Home Buyers and Sellers (Exhibits 3-2 and 7-8)', href: 'https://tcsr.realtor/wp-content/uploads/2026/11/2026-NAR-Profile-of-Buyers-and-Sellers.pdf', date: 'homes bought July 2025 to June 2026, 7,125 responses; read Dec 6, 2026' },
  { name: 'California Assembly Bill 723 (2025), “Real estate: digitally altered images: disclosure”', href: 'https://legiscan.com/CA/text/AB723/', date: 'in effect Jan 1, 2026; read Dec 6, 2026' },
]

export const RV_GETS_LEAD = 'One finished vertical video each time, 15, 30 or 60 seconds long, ready for TikTok, Instagram and other apps.'
export const RV_GETS: { title: string; body: string }[] = [
  { title: 'A script from your listing', body: 'Every number and feature comes from the facts you confirmed. Nothing is made up, and neighborhood details come only from you.' },
  { title: 'Videos for every selling stage', body: RV_VIDEOS_LINE },
  { title: 'Three tones', body: 'Funny, Trustworthy and Luxury. Each one opens differently, moves at its own pace and uses its own words.' },
  { title: 'Your line on screen while you film', body: 'A full-screen camera with the line to say and what to film for each shot. The full rundown scrolls like a teleprompter. Every shot is saved as you go.' },
  { title: 'An end card', body: 'The address, price, beds and baths close the video. On Basic it also shows your name, brokerage, license number and phone.' },
  { title: 'Your listing board', body: 'Each listing keeps its facts, the videos you made and the ones still to make. “Refresh facts” reads the link again when the price or the open house changes.' },
]

export const RV_REAL = { title: 'Filmed by you, not AI video.', body: 'Shutap drafts the script and tells you what to film. Every clip is yours, shot at the real house. Showing your face is optional.' }
export const RV_TRUST: { title: string; body: string }[] = [
  { title: 'Nothing made up.', body: 'Scripts use only the facts on your listing and what you tell us.' },
  { title: 'Written for fair housing.', body: 'Scripts describe the property, never who should buy it.' },
  { title: 'Private.', body: `Your clips stay on your phone. Finished videos are kept ${KEEP_DAYS} days and never train AI.` },
]

export const RV_DEMO_LEAD = 'The product’s own screens, from pasting the link to the saved video, with a real listing.'
/** Under every demo: what the clips are. */
export const RV_DEMO_NOTE = `A demo with a real listing: ${DEMO_PLACE}, read from Redfin on ${DEMO_READ}. The script was written for this demo. The clips are AI illustrations, not real agents and not this home. Your videos are filmed by you.`
export const RV_DEMO_STEPS = ['Paste your listing link', 'Check the facts', 'Pick your video', 'Make the script sound like you', 'Film it, with directions on every shot', 'Save one finished video']

export const RV_COST_LEAD = `Your first ${FREE} videos are free. After that, one plan.`
export const RV_PLANS: { name: string; price: string; per: string; body: string }[] = [
  { name: 'Free', price: '$0', per: '', body: `Your first ${FREE} videos. No card. The end card shows your listing: address, price, beds and baths.` },
  { name: 'Basic', price: BASIC, per: 'a month', body: `${SHOP_VIDEO_CAPS.basic} new video every day. The end card adds your name, brokerage, license number, phone and photo or logo.` },
]

export const RV_FAQ: { q: string; a: string }[] = [
  { q: 'What is Shutap for Realtors?', a: 'A phone tool for real estate agents. It reads your listing, drafts a short video script from its facts, and guides you shot by shot while you film it yourself.' },
  { q: 'How do I make a listing video with it?', a: 'Paste your listing link, check the facts, pick a video and a tone, then film each shot with your line on screen. You get one finished vertical video.' },
  { q: 'Do I have to be on camera?', a: 'No. Choose “Me and the property”, “Property only, my voiceover” or “Property only, no voice”. The script follows your choice.' },
  { q: 'Which listing sites work?', a: 'Zillow, Redfin, Realtor.com and brokerage pages. Some sites block reading; if a link can’t be read, paste the listing text.' },
  { q: 'What if my listing isn’t live yet?', a: 'Paste the text from your MLS sheet or type the basics. You don’t need a public link.' },
  { q: 'Does Shutap make AI video of my listing?', a: 'No. Shutap drafts the script and guides the filming. Every clip is filmed by you, and listing photos are never used.' },
  { q: 'Where do the facts in my script come from?', a: 'From your listing, after you confirm them. You can change any fact. Shutap never adds a neighborhood detail you didn’t give.' },
  { q: 'How long are the videos?', a: '15, 30 or 60 seconds, vertical. A quick reveal or an open-house invite is 15 seconds. A full tour or the full rundown is 60.' },
  { q: 'Which videos can I make?', a: RV_VIDEOS_LINE },
  // the five searches (Candy, Dec 6 2026), each answered with what the product does today
  { q: 'Where do I get real estate video ideas?', a: `Start with the listing you already have. Shutap turns one listing into ${SHOOTS.length} videos across three selling stages: just listed, open house and a price change. Each has its own script, drafted from that listing’s facts, so you never start from a blank page.` },
  { q: 'What are good open house video ideas?', a: `${OPEN.length} to film: “${OPEN[0]!.name}”, posted before the day with the day, the time and one reason to come; “${OPEN[1]!.name}”, a joke filmed while the house is open; and “${OPEN[2]!.name}”, a quick clip on the day. Your video says the day and time exactly as you type them.` },
  { q: 'What real estate TikTok ideas can I film today?', a: 'Take a listing you have and film the 15-second Quick reveal: three shots and a few words. Pick Funny for a joke about house hunting or about yourself. The video is vertical, and TikTok can assign the music when you post.' },
  { q: 'Why do my real estate videos get no views?', a: 'Nobody can tell you for certain, and Shutap does not promise views. The usual trouble with a listing video is that it looks like every other one: a slow walk through the rooms, no first line, nothing said about this house. Shutap gives each video a first line, a script from this listing’s own facts and its own tone, in 15, 30 or 60 seconds.' },
  { q: 'Do you have video ideas for loan officers?', a: 'Shutap for Realtors starts from a listing, so it fits a loan officer who films with an agent partner at that agent’s listing. For videos about your own work, Shutap for Small Businesses drafts a funny video from one thing that happened in your day, and guides the filming the same way.' },
  { q: 'How is Shutap different from AI listing video tools?', a: 'AI video tools make the picture and the voice for you, from the listing’s photos. Shutap makes neither. It drafts the script, shows you what to say and film on every shot, and joins your clips with the words on screen. What people see is really you and really the house.' },
  { q: 'How do I stay authentic if AI helps?', a: 'The facts come from your own listing, you can change every line, and you film the real house yourself, in your own voice. Nothing in the picture or the sound is made by AI.' },
  { q: 'Do I need to be funny?', a: 'No. Pick Funny and Shutap drafts the jokes, about house hunting or about you; tap Funnier on any line for other ways to say it, or edit it. Trustworthy and Luxury have no jokes at all.' },
  { q: 'Can I use it on my computer?', a: 'You make videos on your phone, where the camera is. On a computer you can read how it works and scan the code to start.' },
  { q: 'What does it cost?', a: `Your first ${FREE} videos are free, with no card. Basic is ${BASIC} a month for ${SHOP_VIDEO_CAPS.basic} new video every day.` },
  { q: 'What happens to my videos?', a: `Your clips stay on your phone. Finished videos are kept for ${KEEP_DAYS} days under My creations and you can delete them sooner. Nobody at Shutap watches them.` },
  { q: 'Does Shutap post for me?', a: 'No. You save the video and post it yourself.' },
  { q: 'Does Shutap add music to my video?', a: 'No. Your video keeps the sound your phone recorded. Save the video to your phone, then upload it to the platforms you post on and let them assign music to you.' },
  { q: 'Can I fix one shot without starting over?', a: 'Yes. Each shot opens to edit right after you film it, and again after the last one. Play it back, drag its ends to cut the start or the end, delete it or film that shot again. Your other shots stay as they are.' },
  { q: 'Can I change the words on the video?', a: 'Yes. Drag the words where you want them, make them bigger or smaller, pick a style, or turn them off. Your end card stays.' },
]

export const RV_ABOUT = {
  title: 'Who’s behind this',
  /** what the page is here to solve, in the words agents search with */
  helps: 'Shutap for Realtors is here for the agent asking for real estate video ideas, open house video ideas or real estate TikTok ideas, and for the one asking why their real estate videos get no views. Loan officer video ideas are covered in the questions above. The answer is the same each time: start from one real listing, and film it yourself with a script and directions for every shot.',
  body: 'You film it, you cut it and you place the words, all on your phone. Shutap keeps your own sound and adds no music, so the platforms you post on can assign music to you. Shutap is built in Menlo Park, California by Candy Fan. Write to hello@shutap.com with a question.',
}

/** The structured data for the page: the questions, the three steps and the
 *  product with its real prices. Used in the page's head once it is open. */
export function rvStructuredData(siteUrl: string, path: string): Record<string, unknown>[] {
  const url = `${siteUrl}${path}`
  return [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: RV_FAQ.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
    { '@context': 'https://schema.org', '@type': 'HowTo', name: 'How to make a listing video on your phone', description: RV_DEFINITION, step: RV_STEPS.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.body })) },
    {
      '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Shutap for Realtors', url, applicationCategory: 'MultimediaApplication', operatingSystem: 'iOS, Android (web browser)', description: RV_DESCRIPTION, featureList: RV_GETS.map((g) => g.title),
      offers: [{ '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', description: `First ${FREE} videos` }, { '@type': 'Offer', name: 'Basic', price: PLANS.basic.amount.toFixed(2), priceCurrency: 'USD', description: `${SHOP_VIDEO_CAPS.basic} new video every day` }],
    },
  ]
}
