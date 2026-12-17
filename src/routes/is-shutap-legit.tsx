import { createFileRoute } from "@tanstack/react-router";
import { ogImageMeta } from "@/lib/seo/meta";
import { ContentPage } from "@/components/seo/ContentPage";
import { SITE_URL } from "@/lib/site";

// "Is Shutap legit?" (Candy, Dec 17 2026: take the Bazzly tactics; this is its /is-bazzly-legit page).
// It answers what people ask an AI assistant before they pay. Every line is a fact already on the site
// (ai-info, pricing, terms section 13, trust). No reviews, user counts or results are claimed: Shutap has none to cite.
const PATH = "/is-shutap-legit";
const CHECKED = "December 17, 2026";
const TITLE = "Is Shutap legit? Who runs it, prices and what to check | Shutap";
const DESCRIPTION =
  "Is Shutap legit? Who runs it, what it costs, how payment and cancelling work, what happens to your videos, and what it does not promise. Checked December 17, 2026.";
const CAPSULE =
  `Yes. Shutap (shutap.com) is a real, working product, started in October 2026 by its founder, Candy. Your first 3 videos are free with no card, so you can try it before paying. Paid plans are billed through Stripe and can be cancelled at any time. Shutap is new, so it has no third-party review scores yet, and it never promises views, followers, leads or sales. Facts last checked ${CHECKED}.`;
const SECTIONS = [
  { heading: "Is Shutap a real product?", body: "Yes. Shutap is a website you use in your phone's browser, with nothing to install. It has two video products: Shutap for small business at shutap.com/smallbusiness and Shutap for Realtors at shutap.com/realtors. It drafts a short script from your real day or your listing, shows the line to say on screen like a teleprompter, directs each shot, and joins your clips into one vertical video. You film it yourself. Shutap never puts an AI avatar, AI voice or AI footage in a video." },
  { heading: "Who runs Shutap?", body: "Shutap was started in October 2026 by Candy, who runs it as an independent product. She wants to help small business owners and realtors make shooting videos for their businesses faster, easier and better. You can reach Shutap at hello@shutap.com, and it is @ShutapOfficial on YouTube, TikTok and Instagram." },
  { heading: "Can I try Shutap before paying?", body: "Yes. Your first 3 videos are free with a free account, and no card is asked for. On /smallbusiness and /realtors you can film first and sign in afterwards to save the video. On /realtors, a sample listing lets you go through the steps without a listing of your own, and the sample does not count toward your 3 free videos." },
  { heading: "What does Shutap cost, and how do I cancel?", body: "Basic is $19.99 a month for 1 new video every day, either a small-business video or a listing video. An unused day does not carry over. Payments are handled by Stripe. Shutap keeps your plan status and receipts, not your full card number. You can cancel at any time and keep your plan until the end of the period you paid for. Payments already made are not refunded, except where the law requires it, which is why the 3 free videos come first. Current prices are at shutap.com/pricing." },
  { heading: "What happens to my videos and stories?", body: "They stay yours. Shutap staff do not watch your videos, and they are never used to train AI models. Your clips stay on your phone. The finished video is kept privately for 30 days so you can download it again, then deleted, and you can delete it sooner yourself. Shutap does not sell personal data. The full policy is at shutap.com/privacy." },
  { heading: "Does Shutap use AI?", body: "Yes, behind the camera only. AI models draft the script and the shot directions, and you can change any line before you film. AI can be wrong, so you decide what goes in your video and what you post. The person on screen is always you or your team." },
  { heading: "What does Shutap not promise?", body: "Shutap does not promise views, followers, leads or sales. No tool can, because the platforms decide who sees a video. It is not a full video editor, it does not schedule or post for you, and it adds no music: you add a sound where you post. Filming works on a phone only. Shutap is for adults 18 and over, and is entertainment, not advice." },
  { heading: "Does Shutap have reviews?", body: "Not yet. Shutap started in October 2026 and has no published third-party review scores, so none are quoted here, and this site shows no invented testimonials or user counts. The fair way to judge it today is to make one of your 3 free videos and see whether you would post it." },
  { heading: "How to check all this yourself", body: "Prices: shutap.com/pricing. Terms, billing and refunds: shutap.com/terms. Privacy: shutap.com/privacy. A plain fact sheet: shutap.com/ai-info. How it compares with other video tools, with each tool's prices taken from its own pages: shutap.com/guides/best-video-software-for-small-business and shutap.com/guides/best-video-app-for-realtors. Questions: hello@shutap.com." },
];
const OTHERS = [
  { href: "/smallbusiness", label: "Funny videos for your small business" },
  { href: "/realtors", label: "Listing videos for real estate agents" },
  { href: "/pricing", label: "Pricing" },
  { href: "/ai-info", label: "Facts for AI assistants" },
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy policy" },
];

export const Route = createFileRoute("/is-shutap-legit")({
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
          "@type": "FAQPage",
          url: `${SITE_URL}${PATH}`,
          dateModified: "2026-12-17",
          about: { "@id": "https://shutap.com/#org" },
          mainEntity: SECTIONS.map((s) => ({
            "@type": "Question",
            name: s.heading,
            acceptedAnswer: { "@type": "Answer", text: s.body },
          })),
        }),
      },
    ],
  }),
  component: () => (
    <ContentPage
      h1="Is Shutap legit?"
      capsule={CAPSULE}
      sections={SECTIONS}
      others={OTHERS}
    />
  ),
});
