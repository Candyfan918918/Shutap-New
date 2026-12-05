import { createFileRoute } from "@tanstack/react-router";
import { ogImageMeta } from "@/lib/seo/meta";
import { ContentPage } from "@/components/seo/ContentPage";
import { SITE_URL } from "@/lib/site";
import { breadcrumbScript } from "@/lib/seo/breadcrumbs";
import { FAQ_ITEMS as QA } from "@/lib/seo/faq";
import { SB_FAQ } from "@/lib/shops/page-copy";
import { useSmallBusinessOpen } from "@/hooks/use-smallbusiness-open";

const PATH = "/faq";
const URL = `${SITE_URL}/faq`;
const TITLE = "Shutap FAQ — funny small-business videos, toasts, listing videos and bits";
const DESCRIPTION =
  "Answers about Shutap: is it free, stand-up, sketch and skit, TikTok, who owns the bits, privacy and pricing.";
const CAPSULE =
  "Everything people ask about Shutap: tell it your way and get the bit, AI fills only the gaps, for TikTok, Reels, YouTube Shorts and the stage.";



const OTHERS = [
  { href: "/", label: "Write jokes" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/guides", label: "Guides" },
  { href: "/business", label: "Enterprise" },
  { href: "/trust", label: "Trust & privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      ...ogImageMeta(),
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: QA.map((q) => ({
            "@type": "Question",
            name: q.heading,
            acceptedAnswer: { "@type": "Answer", text: q.body },
          })),
        }),
      },
      breadcrumbScript([{ name: "FAQ", path: "/faq" }]),
    ],
  }),
  component: FaqPage,
});

/** Shutap for small business (Nov 21 2026): its questions are added only for
 *  someone who can open it (launched, or an admin while it is hidden). The
 *  full list is on /smallbusiness. */
const SB_ASKED = ["What is Shutap for small business?", "Is my video made by AI?", "How is Shutap different from AI video tools?", "How do I make funny videos for my business?", "Is there an AI video script?", "How much does it cost?", "How do I get more views on my business videos?", "Does Shutap post the video for me?", "Who can see my videos, and how long are they kept?"];
const SB_QA = SB_FAQ.filter((x) => SB_ASKED.includes(x.q)).map((x) => ({ heading: `Small business: ${x.q}`, body: x.a }));

function FaqPage() {
  const sbOpen = useSmallBusinessOpen();
  return (
    <ContentPage
      breadcrumbs={[{ name: "FAQ", path: "/faq" }]}
      h1="Shutap FAQ"
      capsule={CAPSULE}
      sections={sbOpen ? [...QA, ...SB_QA] : QA}
      others={sbOpen ? [{ href: "/smallbusiness", label: "Small business videos" }, ...OTHERS] : OTHERS}
    />
  );
}
