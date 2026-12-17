import { useSmallBusinessOpen } from '@/hooks/use-smallbusiness-open'
import { createFileRoute } from "@tanstack/react-router";
import { ogImageMeta } from "@/lib/seo/meta";
import { ContentPage } from "@/components/seo/ContentPage";
import { SITE_URL } from "@/lib/site";
import { breadcrumbScript } from "@/lib/seo/breadcrumbs";

const PATH = "/about";
const TITLE = "About Shutap — Funny Videos for Small Business, Toasts & More";
const DESCRIPTION =
  "Meet Shutap: funny videos for your small business from your real stories, plus toasts, listing scripts and bits. How it works, what makes it different, who makes it.";
const CAPSULE =
  "Shutap helps people say it funnier on the occasions that matter, with four products: Shutap for small business for funny videos about your own business, filmed by you with no AI actors; Shutap for Realtors for listing videos filmed on your phone; Toasts for special occasions; and Bits for funnier stories and jokes. You stay human on screen, because customers and clients trust a real person, and AI guides the shoot: the script, your line on screen like a teleprompter, and what to film for each shot. You decide what stays. Your stories and words stay yours.";
const SECTIONS = [
  {
    heading: "What Shutap is",
    body: "People who use humor well get listened to. Shutap amplifies the humor you already have, when you need it: a video about your business, a post, a listing, a toast. Shutap for small business turns something that happened at your business today into a funny video you film yourself. Shutap for Realtors turns a listing into a video you film on your phone, Bits are for funnier stories and jokes, and Toasts are for weddings, holidays, birthdays and every other occasion with a glass raised. Enterprise brings it to company presentations. Shutap works from your material; you decide what stays. Stay funny, stay human.",
  },
  {
    heading: "Bits: your bit, funnier",
    body: "Make your story or joke funnier. Tell it your way, get the bit; AI fills only the gaps. For funnier short videos, filming and acting: you tell the story in your own words, and Shutap cuts it into a hook, setup, two tags and a button and keeps your words word for word. A line your story didn’t cover, the AI copilot drafts, marked “AI draft” so you can change it or keep it. Every line is optional. Stuck on a line? Tap “funnier” for three other ways to say it, yours first. The finished bit becomes a 5-second video to post, and stand-up on the prompter, with delivery cues to rehearse with (beats, pauses for the laugh, voices), a sketch page and a skit to perform. shutap.com/bits",
  },
  {
    heading: "Realtors: your listing, funnier",
    body: "Listing videos for real estate agents, filmed on your phone. Paste your listing link (Zillow, Redfin, Realtor.com or a brokerage page) or the listing text; Shutap reads the facts and you fix anything that is wrong. Pick the listing's status (just listed, open house or price changed), a video and a tone (Funny, Trustworthy or Luxury), and Shutap drafts a short script from the listing's facts. You change any line, then film it yourself shot by shot with a teleprompter on your phone, on camera or as a voiceover. The clips are joined on your phone into one vertical video. No AI video of the house. Your first 3 videos are free; Basic is $19.99 a month for 1 new video every day. shutap.com/realtors",
  },
  {
    heading: "Toasts: your toast, funnier",
    body: "A funny best man or maid of honor speech, or a Thanksgiving, Christmas or office party toast, from your own stories. Your stories become the toast, then you rehearse it, carry cue cards, read from the prompter and keep a keepsake. Best man, maid of honor, Thanksgiving, the holiday party, New Year’s and more: pick the occasion, type your stories in your words, then edit, lock and give it. Names stay in your browser. shutap.com/toasts",
  },
  {
    heading: "Enterprise: your presentation, funnier",
    body: "Talks people listen to and remember. People listen to the speaker who makes them laugh. Bring humor to your decks, pitches and meetings, and walk up with more confidence. Tell us the talk, we scope it and send pricing, and your speakers steer every line. Shutap Enterprise is in development, by request at shutap.com/business.",
  },
  {
    heading: "Why Shutap is different",
    body: "Most AI tools write for you. Shutap starts from what only you have (your story, your listing, your memories of the person) and builds from it, so the result couldn't belong to anyone else. For small-business and listing videos, the AI stays behind the camera: it drafts the script, shows your line on screen like a teleprompter and directs every shot. The people on camera are you and your team, never an AI avatar, because a customer or a client is deciding whether to trust a real person. Every line draws on the Lab's in-house dataset, which the Shutap team writes, selects and rates, never from users.",
  },
  {
    heading: "The Shutap Humor Amplifier Lab",
    body: "Shutap's research arm. It writes, selects and rates the in-house joke dataset every product draws on (never from users), builds the technique bank behind the videos, bits and toasts, publishes The funniest and the guides, and does the work behind Shutap Enterprise. Its line: stay funny, stay human.",
  },
  {
    heading: "The funniest: learn from the best",
    body: "Who's the funniest president, billionaire, actor or philosopher, according to the people who rank them, and how they did it, broken into techniques for a post, a listing video, a toast or a presentation, each with an original example line. Read them at shutap.com/funniest.",
  },
  {
    heading: "My creations",
    body: "Every video, bit and toast you make is saved under your profile in My creations. Once paid for, it's yours to open and download again any time.",
  },
  {
    heading: "What to post today",
    body: "For creators who post every day: the homepage has a fresh hook, a short bit and a tag each day, drawn from what's trending.",
  },
  {
    heading: "Rooms",
    body: "Public feeds by topic: office, work, family, school, live and social. Post a bit under your Shutap name, get likes and comments, and follow writers you like.",
  },
  {
    heading: "The one rule",
    body: "A bit goes at the situation, never at a real person someone could identify. A toast can tease the person you're toasting, and their name never leaves your browser. Your own work keeps the names you typed; names, places and contact details are removed from anything you post to a room, and anyone can report a post.",
  },
  {
    heading: "What's coming next",
    body: "Enterprise presentations come first, by request. After that we're exploring screenwriting and audio stories. These are plans, not dates.",
  },
  {
    heading: "Free to start",
    body: "A free account (one tap with Google or Apple) gets your first 3 videos with no Shutap mark, 3 free bits and your first toast, the last two marked \"— shutap.com\". Basic is $19.99 a month: 1 new video every day, 3 bits a day with rewrites, 1 toast a month, no watermark. Pro is $49.99 a month: unlimited bits and toasts, plus the Mirror. One toast on its own is $12.99. You pay to make something, never to use it.",
  },
  {
    heading: "Where Shutap is heading",
    body: "Shutap is building toward being the growth team your small business doesn't have. Today that means one thing: funny videos you film yourself, with AI guiding the shoot. Planned next, for the same owners: a check of how your business shows up in AI answers such as ChatGPT, and a watcher for new customer reviews. Neither is available yet, and no date is set.",
  },
  {
    heading: "Who makes Shutap",
    body: "Shutap was started in October 2026 by Candy, who runs it as an independent product. She wants to help small business owners and realtors make shooting videos for their businesses faster, easier and better. She struggled to get traffic through TikTok and Instagram herself, and believes AI can make that easier. She also holds that AI-generated video is the wrong answer: she calls it \"the worst creation in human history\", poison and brain rot. So Shutap uses AI for the script and the guidance, and keeps the video human and authentic. Questions, ideas or press: hello@shutap.com. Enterprise: shutap.com/business. Adults 18+. Shutap is entertainment, not therapy or advice.",
  },
];
const OTHERS = [
  { href: "/bits", label: "Bits" },
  { href: "/realtors", label: "Realtors" },
  { href: "/toasts", label: "Toasts" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/guides", label: "Guides" },
  { href: "/funniest", label: "The funniest" },
  { href: "/business", label: "Enterprise" },
  { href: "/faq", label: "FAQ" },
  { href: "/trust", label: "Trust & privacy" },
];

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}${PATH}` },
      ...ogImageMeta(),
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}${PATH}` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "About Shutap",
          description: DESCRIPTION,
          url: `${SITE_URL}${PATH}`,
          mainEntity: {
            "@type": "Organization",
            name: "Shutap",
            url: SITE_URL,
                        description: "Shutap makes funny videos for small businesses and listing videos for real estate agents, scripted from your real stories and listings and filmed by you on your phone, with no AI actors. Also Shutap Toasts (funny speeches for special occasions) and Shutap Bits (funnier stories and jokes).",
          },
        }),
      },
      breadcrumbScript([{ name: "About", path: PATH }]),
    ],
  }),
  component: AboutPage,
});

/** Shutap for small business (Nov 21 2026): shown only to someone who can
 *  open it (launched, or an admin while it is hidden), after the toasts. */
const SB_SECTION = {
  heading: "Small business: funny videos from your real stories",
  body: "Say one thing that happened at your business today, or tap “Surprise me”. Shutap drafts three short skits about it in your own tone; you pick one, change any line, and film three short clips on your phone with a prompt on screen that tells you what to say and film. Your phone puts them together into one vertical video with the words on it and your logo, name and address at the end, ready to save and post. You or your team are on camera: there are no AI actors, AI voices or AI footage. Free covers your first 3 videos; Basic is 1 new video every day. It works on a phone, not on a computer.",
};

function AboutPage() {
  const sbOpen = useSmallBusinessOpen();
  const at = SECTIONS.findIndex((x) => x.heading.startsWith("Toasts"));
  const sections = sbOpen ? [...SECTIONS.slice(0, at + 1), SB_SECTION, ...SECTIONS.slice(at + 1)] : SECTIONS;
  return (
    <ContentPage
      breadcrumbs={[{ name: "About", path: PATH }]}
      h1="About Shutap"
      capsule={CAPSULE}
      sections={sections}
      whoDoesWhat
      others={OTHERS}
    />
  );
}
