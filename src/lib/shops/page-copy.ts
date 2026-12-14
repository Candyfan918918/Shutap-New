// Shutap for small business: the words on the product page under the first
// screen (Nov 21 2026): how it works, what you get, how a business gets
// more views on its videos, about, and the questions people ask.
//
// Rules for every line here (Candy; claude/seo/seo-update-2026-11-21.md):
// - Only what the product does today. Nothing about sending to TikTok
//   (Part 2) or Pro for small business (Part 3) until they ship.
// - Never promise views, followers, customers or sales, and never a number
//   we did not measure.
// - What TikTok or Instagram does comes only from their own pages, listed
//   in SOURCES with the day each was read.
// - Never say Shutap writes it for you: Shutap drafts, the owner picks,
//   changes and films.
import { KEEP_DAYS, WEEK_GOAL } from './shop'
import { SHOP_VIDEO_CAPS } from '../entitlements'
import { PLANS, usd } from '../pricing'

export const SB_PATH = '/smallbusiness'
export const SB_TITLE = 'Make Funny Videos for Your Small Business or Shop | Shutap'
export const SB_DESCRIPTION = `Want more views on your business videos? Make funny videos for your business or shop: a script from your real stories, a prompt while you shoot, no AI actors. First ${SHOP_VIDEO_CAPS.free} videos free.`

const BASIC = usd(PLANS.basic.amount)

/** The headings on the page. Each says what the section is in the words
 *  owners search with (Candy, Dec 4 2026: funny videos for your business or
 *  shop, more views, staying authentic, an AI-drafted script). */
export const SB_HEADS = {
  how: 'How to make funny videos for your business',
  real: 'Stay authentic: you film it yourself',
  get: 'One finished video for your business, ready to post',
  views: 'How to get more views on your business videos',
  about: 'The creative team your small business or shop doesn’t have',
  faq: 'Questions about funny videos for your business',
  // a computer's own sections
  screens: 'How to make funny videos for your business, in six screens',
  versus: 'Stay authentic: your customers see you, not an AI actor',
  count: 'Plain terms, before you film anything',
}

export const SB_STEPS: { title: string; body: string }[] = [
  { title: 'Say what happened', body: 'Talk or type one sentence about your day at work: a funny customer, a weird order, the thing everyone asked for. Nothing happened? Tap “Surprise me”.' },
  { title: 'Pick a skit and film it', body: 'Shutap drafts three short skits about your own business. Pick one, change any line, then film three short clips. The line to say is on the screen while you film.' },
  { title: 'Save it and post it', body: 'Your phone puts the clips together with the words on screen and your business at the end. Save the video and post it on TikTok, Instagram or anywhere else.' },
]

export const SB_GET: string[] = [
  'One vertical video of 7, 15 or 30 seconds, made from three clips you film',
  'The words on screen in one of five looks: Big caps, Classic, Marker, Comic or Typewriter',
  'Your own voice, recorded with the clips. Shutap adds no music; the platforms you post on can assign music to you',
  'An end card with your logo, your business’s name and its address, in your logo’s color',
  'A code word, if you want one: customers say it at the counter for a freebie or a promotion you choose, and you count how many do',
  `Every video kept for ${KEEP_DAYS} days in My creations to download again`,
  `A weekly tracker that aims for ${WEEK_GOAL} videos a week, and an email reminder if you turn it on`,
  'No Shutap mark on your video',
]

export type ViewsPoint = { title: string; says: string; so: string }
/** How a small business gets more views on its videos: what the platforms
 *  themselves say (sourced), then what that means for one video. */
export const SB_VIEWS_INTRO = 'No tool can promise views, and Shutap does not. What TikTok and Instagram say they look at is public, though, and most of it comes down to one thing: whether people watch your video to the end and pass it on.'
export const SB_VIEWS: ViewsPoint[] = [
  { title: 'People watching to the end', says: 'TikTok calls someone watching a longer video from beginning to end a strong sign of interest. Instagram lists watching a reel all the way through among the predictions that matter most for Reels.', so: 'Keep it short and save the turn for the last line. A Shutap video is three shots, and the joke lands on the third.' },
  { title: 'People sharing it', says: 'Instagram names how likely someone is to reshare a reel first among those predictions. TikTok counts the videos people like and share and the comments they post.', so: 'Give people a reason to send it to a friend. A joke about something that really happened at a place they know is one.' },
  { title: 'You do not need followers first', says: 'TikTok says follower count, and whether an account has had hit videos before, are not direct factors in what it recommends. Instagram says most of the reels people see are from accounts they do not follow.', so: 'A new account can be seen. Each video stands on its own, so post the next one.' },
  { title: 'Sound on, no watermark, real footage', says: 'Instagram says it shows reels less when they are muted, watermarked, low-resolution or mostly text.', so: 'Shutap records your voice with the clips, films with your phone’s camera, and puts no Shutap mark on the video.' },
]
export const SB_SOURCES: { name: string; href: string; date: string }[] = [
  { name: 'TikTok Newsroom, “How TikTok recommends videos #ForYou”', href: 'https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you/', date: 'published June 18, 2020; read Nov 21, 2026' },
  { name: 'Instagram, “Instagram Ranking Explained” by Adam Mosseri', href: 'https://about.instagram.com/blog/announcements/instagram-ranking-explained', date: 'published May 31, 2023; read Nov 21, 2026' },
]

/** Why the owner films it: what sets this apart from tools that make the
 *  whole video with AI. Platform and survey facts are sourced in
 *  SB_REAL_SOURCES; nothing here says filmed video gets more views, because
 *  no platform publishes that (Candy asked for the claim Dec 4 2026; it has
 *  no source, so it is not made). */
export const SB_REAL_LINE = 'Your story, your face, your phone. No AI actors: you or your team film it.'
export const SB_REAL_INTRO = 'AI video tools make the whole video for you: a face that is not yours, a voice that is not yours, a counter that does not exist. Shutap goes the other way. It helps with the idea and the lines, and the video is you, your team and your own counter, filmed on your phone.'
export const SB_REAL: { title: string; says: string; so: string }[] = [
  { title: 'People can turn AI-made video down', says: 'TikTok requires realistic AI-made content to carry a label and says it has labelled over 1.3 billion videos. In November 2025 it said it would test a setting that lets people choose how much AI-made content shows in their For You feed.', so: 'What you film is real footage of real people. There is nothing AI-made in the picture or the sound to label.' },
  { title: 'Customers say real people are what they trust', says: 'In a 2025 survey by the video company Animoto of over 450 US consumers and marketers, 36% of consumers said an AI-made video would lower their opinion of the brand, and nearly 68% named real people in the video as what makes it feel authentic.', so: 'Your regulars know your face. Seeing it is the point.' },
  { title: 'The story is yours too', says: 'Every skit starts from what you said happened today. Shutap never makes up a price, an offer or a fact about your business, and you can change any line before you film.', so: 'It is your day, in your words, with a funnier last line.' },
]
export const SB_REAL_NOTE = 'No platform publishes how filmed video does against AI-made video, so we will not give you a number for it.'
export const SB_REAL_SOURCES: { name: string; href: string; date: string }[] = [
  { name: 'TikTok Newsroom, “More ways to spot, shape and understand AI-generated content”', href: 'https://newsroom.tiktok.com/more-ways-to-spot-shape-and-understand-ai-generated-content?lang=en-GB', date: 'published Nov 24, 2025; read Dec 4, 2026' },
  { name: 'Animoto, 2026 State of Video Report (press release)', href: 'https://www.businesswire.com/news/home/20260121875037/en', date: 'published Jan 21, 2026; read Dec 4, 2026' },
]

/** The six screens an owner meets, in order: what to do on each. Shown on a
 *  computer beside a picture of each screen. Only what the screens do today. */
export const SB_SCREENS: { title: string; short: string; body: string }[] = [
  { title: 'Confirm your business', short: 'Find it on Google. Confirm it once.', body: 'Type your business name and city in one box. Shutap finds it on Google with its address and logo. Confirm it and add what you are known for. You do this once.' },
  { title: 'Say what happened today', short: 'Talk or type one sentence.', body: 'Tap the mic and talk, or type one sentence: a funny customer, a weird order, the thing everyone asked for. Nothing happened? Tap “Surprise me”.' },
  { title: 'Pick today’s skit', short: 'Three skits. Pick one.', body: 'Shutap drafts three short skits about your business. Open each one to see its hook and its three shots, and pick the one that sounds like you.' },
  { title: 'Change any line', short: 'Tap “Funnier”, or edit it.', body: 'What you say and what you film, shot by shot, on one screen. Tap “Funnier” for three other ways to say a line, or edit the words and the direction yourself.' },
  { title: 'Film it, shot by shot', short: 'Three clips, the line on screen.', body: 'Three short clips. For each one the screen shows two steps: what to film, then the exact words to say, just as you approved them. Each shot opens to edit right after you film it: cut its start or end, delete it or film it again.' },
  { title: 'Save it and post it', short: 'Save it. Post it anywhere.', body: 'Your phone joins the clips with the words on screen and ends on your logo, name and address. Save the video and post it on TikTok, Instagram or anywhere else. Shutap does not post for you.' },
]

/** AI video tools against Shutap, row by row. */
export const SB_VERSUS: { what: string; ai: string; us: string }[] = [
  { what: 'Who is on screen', ai: 'A face made by AI', us: 'You or your team' },
  { what: 'The voice', ai: 'A voice made by AI', us: 'Your own, recorded with the clips' },
  { what: 'The place', ai: 'A set that does not exist', us: 'Your real counter, kitchen or chair' },
  { what: 'The story', ai: 'Whatever was typed into a prompt', us: 'Something that happened at your business today' },
  { what: 'What AI does', ai: 'Makes the whole video', us: 'Drafts the skit. You pick, change and film it' },
  { what: 'On TikTok', ai: 'Realistic AI-made content must carry a label', us: 'Real footage, so nothing to label' },
]

/** Three numbers from the sources in SB_REAL_SOURCES, with what each one counts. */
export const SB_REAL_STATS: { n: string; what: string; from: string }[] = [
  { n: '36%', what: 'of consumers said an AI-made video would lower their opinion of the brand', from: 'Animoto survey, 2025' },
  { n: '68%', what: 'named real people in the video as what makes it feel authentic', from: 'Animoto survey, 2025' },
  { n: '1.3 billion', what: 'videos TikTok says it has labelled as AI-made', from: 'TikTok Newsroom, Nov 2025' },
]

/** What an owner can count on. Each line is something the product does today. */
export const SB_COUNT_ON: { title: string; body: string }[] = [
  { title: 'Free to start', body: `Your first ${SHOP_VIDEO_CAPS.free} videos are free, with no card. After that Basic is ${BASIC} a month for one business. Cancel anytime.` },
  { title: 'Your videos stay yours', body: `Only you can see them. A finished video is kept privately for ${KEEP_DAYS} days so you can download it again, then deleted. You can delete it sooner.` },
  { title: 'Never used to train AI', body: 'Shutap staff do not watch your videos or read your stories. They are never used to train AI and never published.' },
  { title: 'No Shutap mark on your video', body: 'On any plan. The video ends on your own logo, name and address.' },
  { title: 'Nothing made up about you', body: 'A price, a discount or the word “free” appears only if you typed it. Shutap does not make up hours, awards, products or staff.' },
  { title: 'A person you can write to', body: 'Shutap is made in Menlo Park, California. Founder: Candy Fan. Write to hello@shutap.com.' },
]

/** What it does for an owner, in the words owners use for it (Candy, Dec 4
 *  2026). Each line is something the product does today; none promises a
 *  result. `icon` names a drawing in Benefits.tsx. */
export const SB_BENEFITS_HEAD = 'What Shutap does for your business videos'
export const SB_BENEFITS: { icon: string; title: string; line: string }[] = [
  { icon: 'story', title: 'Scripted from your real stories', line: 'Every skit starts from something that really happened at your business.' },
  { icon: 'tone', title: 'A funny script in your own tone', line: 'Dry, warm, sassy or big and goofy. Change any line.' },
  { icon: 'prompt', title: 'A prompt to guide you while you shoot', line: 'Each shot shows what to say and what to film.' },
  { icon: 'team', title: 'You and your team, with AI guidance', line: 'AI helps with the script and the shots. The people on camera are real.' },
  { icon: 'daily', title: 'Three new skits every day', line: 'From your day, the calendar and what you are known for.' },
  { icon: 'edit', title: 'No editing', line: 'Your phone joins the clips and puts the words on screen.' },
  { icon: 'card', title: 'Ends on your logo and address', line: 'With a code word customers can say at the counter.' },
  { icon: 'short', title: 'Short, with the joke on the last line', line: '7, 15 or 30 seconds, vertical for TikTok and Instagram.' },
  { icon: 'lock', title: 'Private, and yours', line: 'No Shutap mark. Never used to train AI.' },
  { icon: 'free', title: 'Free to start', line: `Your first ${SHOP_VIDEO_CAPS.free} videos, with no card.` },
]

/** The three points beside the introduction on a computer. */
export const SB_POINTS: string[] = ['A funny script from your real stories, in your own tone.', 'A prompt on screen to guide you while you shoot.', 'You or your team on camera. No AI actors.']

/** What the owner gets, as short labels (the full lines are SB_GET, a tap away). */
export const SB_GET_SHORT: string[] = ['7, 15 or 30 seconds', 'Words on screen, 5 looks', 'Your own voice', 'End card with your logo', 'A code word, if you want', `Kept ${KEEP_DAYS} days`, `Weekly tracker, ${WEEK_GOAL} a week`, 'No Shutap mark']
export const SB_REAL_SHORT = 'AI video tools make the face, the voice and the place. With Shutap, all three are really yours.'
export const SB_VIEWS_SHORT = 'No tool can promise views, and Shutap does not. This is what TikTok and Instagram say they look at.'

export const SB_ABOUT: string[] = [
  'Shutap for small business helps owners with a phone and no creative team make funny videos about their own business: coffee shops, restaurants, salons, barber shops, car shops, gyms, stores and any other small business with something happening at the counter.',
  'It is funny only, in your own tone: dry, warm, sassy or big and goofy. Shutap drafts the skits from your real stories; you choose one, change what you like and film it with a prompt on screen. The joke is about the situation, never about a person, and Shutap never makes up a price, an offer or a fact about your business.',
  'You film it, you cut it and you place the words, all on your phone. Shutap keeps your own sound and adds no music, so the platforms you post on can assign music to you.',
  'Shutap is made in Menlo Park, California. Founder: Candy Fan. Questions: hello@shutap.com. It is for adults 18 and over and is entertainment.',
]

export const SB_FAQ: { q: string; a: string }[] = [
  { q: 'What is Shutap for small business?', a: 'A way to make a short funny video about your own business on your phone. You say one thing that happened today, Shutap drafts three skits about your business, you pick one and change any line, film three short clips, and your phone puts them together into one video with the words on screen.' },
  { q: 'Is my video made by AI?', a: 'No. Shutap uses AI to draft the three skits from what you said happened. The video itself is filmed by you on your phone: your face or your team’s, your voice, your business. There are no AI actors, AI voices or AI footage in it.' },
  { q: 'How is Shutap different from AI video tools?', a: 'AI video tools make the picture and the voice for you. Shutap makes neither. It drafts the skit, shows you what to say and film for each shot, and joins your three clips with the words on screen. What people see is really you and really your business.' },
  { q: 'How do I make funny videos for my business?', a: 'Open shutap.com/smallbusiness on your phone. Confirm your business, say one thing that happened today, pick one of three skits, change any line, and film three short clips with the line to say on screen. Your phone joins them into one video.' },
  { q: 'Does it work for my shop?', a: 'Yes. Coffee shops, barber shops, boutiques, bakeries, repair shops, salons, restaurants, gyms and any other small business or shop with something happening at the counter.' },
  { q: 'Is there an AI video script?', a: 'Yes. Shutap uses AI to draft three short scripts from what you said happened, each with a hook and three shots. You pick one, change any line, and film it yourself. The AI helps with the script; the video is not AI-made.' },
  { q: 'How do I stay authentic if AI helps?', a: 'The idea comes from your own day, you can change every line, and you or your team are the ones on camera, in your own voice, at your own counter. Nothing in the picture or the sound is made by AI.' },
  { q: 'How much does it cost?', a: `Your first ${SHOP_VIDEO_CAPS.free} videos are free. After that, Basic is ${BASIC} a month for ${SHOP_VIDEO_CAPS.basic} new video every day for one business. An unused day does not carry over. Cancel anytime.` },
  { q: 'How do I get more views on my business videos?', a: 'Nobody can promise that, and we do not. What TikTok and Instagram say they look at is whether people watch to the end and share. A short skit with the turn on the last line is built for both. See “How to get more views on your business videos” on this page for what the platforms say, with their own pages linked.' },
  { q: 'Do I need to be funny?', a: 'No. You say what happened in your own words. Shutap drafts three skits and you pick. On any line you can tap “Funnier” to see three other ways to say it, or edit it yourself.' },
  { q: 'What if nothing funny happened today?', a: 'Tap “Surprise me”. The skits then come from the calendar and from what your business is known for.' },
  { q: 'Do I need to download an app?', a: 'No. It runs in your phone’s browser at shutap.com/smallbusiness. Your phone will ask to use the camera and microphone the first time you film.' },
  { q: 'Can I use it on a computer?', a: 'No. You film with your phone’s camera, so it works on a phone. On a computer the page shows a code to scan with your phone.' },
  { q: 'Does Shutap post the video for me?', a: 'No. You save the finished video to your phone and post it yourself on TikTok, Instagram or anywhere else.' },
  { q: 'Do I have to be on camera?', a: 'No. Choose “Me”, “Me + team” or “No faces”. With “No faces” every shot is hands, products and the counter. Never film a real customer.' },
  { q: 'What is the code word?', a: 'One to three words from the skit that customers can say at the counter for a freebie or a promotion you choose. It shows at the end of the video, and you tap a counter each time someone says it. You can also choose no code word.' },
  { q: 'Will Shutap invent a price or an offer?', a: 'No. A price, a discount or the word “free” appears only if you typed it yourself. Shutap does not make up hours, awards, products or staff.' },
  { q: 'Does it add music?', a: 'No. Your video keeps the sound your phone recorded. Save the video to your phone, then upload it to the platforms you post on and let them assign music to you.' },
  { q: 'Can I fix one shot without starting over?', a: 'Yes. Each shot opens to edit right after you film it, and again after the last one. Play it back, drag its ends to cut the start or the end, delete it or film that shot again. Your other shots stay as they are.' },
  { q: 'Can I change the words on the video?', a: 'Yes. Drag the words where you want them, make them bigger or smaller, pick a style, or turn them off. Your end card stays.' },
  { q: 'Is there a Shutap logo on my video?', a: 'No, on any plan. The end of the video shows your own logo, name and address.' },
  { q: 'Who can see my videos, and how long are they kept?', a: `Only you. The three clips you film stay on your phone. The finished video is kept in private storage for ${KEEP_DAYS} days so you can download it again, then deleted, and you can delete it sooner. Shutap staff do not watch your videos, and they are never used to train AI models.` },
  { q: 'My business is not on Google. Can I still use it?', a: 'Yes. Type your business in yourself and add what it is known for.' },
  { q: 'I have more than one location. What do I do?', a: 'Basic covers one location. Pick the one you film at.' },
]
