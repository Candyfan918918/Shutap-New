import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/seo/ContentPage";
import { GUIDES, GUIDE_TOPICS, guidePath, guidesInTopic, topicPath } from "@/lib/seo/guides";
import { guidesIndexHead } from "@/lib/seo/heads.functions";

const PATH = "/guides";
const CAPSULE =
  "To make a joke or story funnier, keep your own words and work one line at a time: a hook, a setup, two tags and a button. These guides from the Shutap Humor Amplifier Lab show how, with full worked examples: making your story or joke funnier, writing a funny listing description or video, and making a wedding speech funny. Every technique here is in the bank Shutap drafts from.";

const toItems = (kind: "tool" | "guide" | "business") =>
  GUIDES.filter((g) => g.kind === kind).map((g) => ({
    href: guidePath(g.slug),
    label: g.h1,
    blurb: g.blurb,
  }));

// Guides grouped by topic: the newest few per topic, then a link to the topic
// hub that lists all of them. Stays readable however many articles exist.
const PER_TOPIC = 5;
const topicGroups = () =>
  GUIDE_TOPICS.map((t) => ({ t, list: guidesInTopic(t.id) }))
    .filter((x) => x.list.length > 0)
    .map(({ t, list }) => ({
      heading: t.label,
      items: [
        ...list.slice(0, PER_TOPIC).map((g) => ({ href: guidePath(g.slug), label: g.h1, blurb: g.blurb })),
        { href: topicPath(t.id), label: `All ${t.label.toLowerCase()} guides (${list.length}) →`, blurb: t.description },
      ],
    }));
const untopicGuides = () =>
  GUIDES.filter((g) => g.kind === "guide" && !g.topic).map((g) => ({ href: guidePath(g.slug), label: g.h1, blurb: g.blurb }));

export const Route = createFileRoute("/guides/")({
  codeSplitGroupings: [["component"]],
  // Dec 9 2026: the head is built on the server (keeps guide text out of the main script)
  loader: () => guidesIndexHead(),
  head: ({ loaderData }) => loaderData ?? {},
  component: () => (
    <ContentPage
      breadcrumbs={[{ name: "Guides", path: PATH }]}
      h1="How to make it funnier: jokes, stories, listings and wedding speeches"
      capsule={CAPSULE}
      sections={[]}
      linkGroups={[
        { heading: "Tools", items: [
          { href: "/humor-amplifier", label: "Shutap Bits", blurb: "Turn what happened into a post: a bit in your voice, a 5-second video — not random one-liners." },
          ...toItems("tool"),
        ] },
        ...topicGroups(),
        ...(untopicGuides().length ? [{ heading: "More guides", items: untopicGuides() }] : []),
        {
          heading: "Shutap Enterprise (in development)",
          items: [
            { href: "/business", label: "Request pricing and solutions", blurb: "Humor for presentations, demos, launches and meetings." },
            ...toItems("business"),
          ],
        },
      ]}
      cta={{ label: "Write your bit. Funnier only where you ask.", href: "/bits" }}
      others={[
        { href: "/funniest", label: "The funniest people and their techniques" },
        { href: "/how-it-works", label: "How it works" },
        { href: "/pricing", label: "Pricing" },
        { href: "/faq", label: "FAQ" },
        { href: "/about", label: "About" },
      ]}
    />
  ),
});
