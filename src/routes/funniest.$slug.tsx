import { createFileRoute, notFound } from "@tanstack/react-router";
import { SeoPage } from "@/components/seo/SeoPage";
import { FunniestPage } from "@/components/seo/FunniestPage";
import { FUNNIEST, FUNNIEST_HUB, funniestPath, getFunniest, type FunniestEntry } from "@/lib/seo/funniest";
import { funniestHead } from "@/lib/seo/heads.functions";

/** Related entries, falling back to the newest other entries so every page links two siblings. */
function siblings(e: FunniestEntry): FunniestEntry[] {
  const picked = e.related
    .map((s) => getFunniest(s))
    .filter((x): x is FunniestEntry => !!x && x.slug !== e.slug);
  const rest = [...FUNNIEST]
    .reverse()
    .filter((x) => x.slug !== e.slug && !picked.some((p) => p.slug === x.slug));
  return [...picked, ...rest].slice(0, 3);
}

export const Route = createFileRoute("/funniest/$slug")({
  // Dec 9 2026: the head is built on the server (keeps every entry out of the main script)
  loader: async ({ params }) => {
    const r = await funniestHead({ data: { slug: params.slug } });
    if (!r) throw notFound();
    return r;
  },
  head: ({ loaderData }) => loaderData?.head ?? { meta: [{ title: "Not found — Shutap" }, { name: "robots", content: "noindex, follow" }] },
  component: FunniestRoute,
  notFoundComponent: () => (
    <SeoPage>
      <h1 className="text-2xl font-semibold">That page doesn't exist.</h1>
      <a href={FUNNIEST_HUB} className="mt-4 inline-block underline">
        See the whole series →
      </a>
    </SeoPage>
  ),
});

function FunniestRoute() {
  const { slug } = Route.useParams();
  const e = getFunniest(slug);
  if (!e) return null;
  return (
    <FunniestPage
      entry={e}
      breadcrumbs={[
        { name: "The funniest", path: FUNNIEST_HUB },
        { name: e.h1, path: funniestPath(e.slug) },
      ]}
      others={[
        ...siblings(e).map((x) => ({ href: funniestPath(x.slug), label: `Funniest ${x.category}` })),
        { href: FUNNIEST_HUB, label: "The whole series" },
        { href: "/smallbusiness", label: "Funny videos for your small business" },
        { href: "/realtors", label: "Listing videos for real estate agents" },
        { href: "/guides", label: "Guides" },
      ]}
    />
  );
}
