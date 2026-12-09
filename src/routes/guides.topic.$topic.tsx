import { createFileRoute, notFound } from "@tanstack/react-router";
import { Route as RootRoute } from "./__root";
import { ContentPage } from "@/components/seo/ContentPage";
import { SeoPage } from "@/components/seo/SeoPage";
import { GUIDE_TOPICS, getTopic, guidePath, guidesInTopic, topicPath } from "@/lib/seo/guides";
import { topicHead } from "@/lib/seo/heads.functions";

// Topic hub: one cluster of guides, newest first. Grows on its own as the
// daily article agent adds files with this topic.
export const Route = createFileRoute("/guides/topic/$topic")({
  codeSplitGroupings: [["component"]],
  // Dec 9 2026: the head is built on the server (keeps guide text out of the main script)
  loader: async ({ params }) => {
    const r = await topicHead({ data: { topic: params.topic } });
    if (!r) throw notFound({ routeId: "/guides/topic/$topic" });
    return r;
  },
  head: ({ loaderData }) => loaderData?.head ?? { meta: [{ title: "Not found — Shutap" }, { name: "robots", content: "noindex, follow" }] },
  component: TopicRoute,
  errorComponent: (props) => {
    const ErrorPage = RootRoute.options.errorComponent;
    return ErrorPage ? <ErrorPage {...props} /> : null;
  },
  notFoundComponent: () => (
    <SeoPage>
      <h1 className="text-2xl font-semibold">That topic doesn't exist yet.</h1>
      <a href="/guides" className="mt-4 inline-block underline">
        See all guides →
      </a>
    </SeoPage>
  ),
});

function TopicRoute() {
  const { topic } = Route.useParams();
  const t = getTopic(topic);
  if (!t) return null;
  const list = guidesInTopic(t.id);
  const otherTopics = GUIDE_TOPICS.filter((x) => x.id !== t.id && guidesInTopic(x.id).length > 0);
  return (
    <ContentPage
      tryIt={`guides/topic/${t.id}`}
      breadcrumbs={[
        { name: "Guides", path: "/guides" },
        { name: t.label, path: topicPath(t.id) },
      ]}
      h1={t.h1 ?? t.label}
      capsule={t.intro}
      sections={[]}
      linkGroups={[
        {
          heading: `${list.length} ${list.length === 1 ? "guide" : "guides"}`,
          items: list.map((g) => ({ href: guidePath(g.slug), label: g.h1, blurb: g.blurb })),
        },
      ]}
      cta={t.cta ?? { label: "Write your bit. Funnier only where you ask.", href: "/bits" }}
      others={[
        ...otherTopics.map((x) => ({ href: topicPath(x.id), label: x.label })),
        { href: "/guides", label: "All guides" },
        { href: "/funniest", label: "The funniest" },
      ]}
    />
  );
}
