import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/seo/ContentPage";
import { FunniestBrowser } from "@/components/seo/FunniestBrowser";
import { FUNNIEST, FUNNIEST_HUB } from "@/lib/seo/funniest";
import { funniestIndexHead } from "@/lib/seo/heads.functions";

const CAPSULE =
  "Each page answers one question, like who was the funniest US president, using published rankings rather than our opinion. Then it breaks down how that person was funny into techniques you can use to make a bit, a listing video or a wedding speech funnier, each with an original example line and a way to try it. The Shutap Humor Amplifier Lab publishes the series, and every technique goes into the bank Shutap drafts from.";

export const Route = createFileRoute("/funniest/")({
  // Dec 9 2026: the head is built on the server (keeps every entry out of the main script)
  loader: () => funniestIndexHead(),
  head: ({ loaderData }) => loaderData ?? {},
  component: () => (
    <ContentPage
      breadcrumbs={[{ name: "The funniest", path: FUNNIEST_HUB }]}
      h1="The funniest people in the world, and what to take from them — from the Shutap Humor Amplifier Lab"
      capsule={CAPSULE}
      sections={[]}
      cta={{ label: "Make your story funnier with a technique", href: "/bits" }}
      others={[
        { href: "/guides", label: "Guides" },
        { href: "/guides/how-to-turn-a-story-into-a-bit", label: "How to turn a story into a bit" },
        { href: "/how-it-works", label: "How it works" },
        { href: "/about", label: "About" },
      ]}
    >
      <FunniestBrowser entries={FUNNIEST} />
    </ContentPage>
  ),
});
