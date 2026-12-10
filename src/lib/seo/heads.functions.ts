// Search heads for the guide and "funniest" pages, built on the server
// (Dec 9 2026). The routes used to build them in the browser too, which put
// every article and every funniest entry (about 2 MB of text) into the script
// every page loads, /smallbusiness and /realtors included. Now the routes ask
// for the head here; the text itself comes only with the page that shows it.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ogImageMeta } from './meta'
import { breadcrumbScript } from './breadcrumbs'
import { SITE_URL } from '@/lib/site'
import { GUIDES, getGuide, getTopic, guidePath, guidesInTopic, topicPath } from './guides'
import { FUNNIEST, FUNNIEST_HUB, funniestPath, getFunniest } from './funniest'

const Slug = z.object({ slug: z.string().max(200) })

export const guideHead = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => Slug.parse(d))
  .handler(async ({ data }) => {
    const g = getGuide(data.slug)
    if (!g) return null
    const path = guidePath(g.slug);
    const url = `${SITE_URL}${path}`;
    const jsonLd =
      g.kind !== "tool"
        ? {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: g.h1,
            description: g.description,
            url,
            datePublished: g.published,
            dateModified: g.updated ?? g.published,
            ...(g.keyword ? { keywords: g.keyword } : {}),
            ...(g.sources?.length ? { citation: g.sources.map((s) => s.url) } : {}),
            author: { "@type": "Organization", name: "Shutap", url: SITE_URL },
            publisher: { "@type": "Organization", name: "Shutap", url: SITE_URL },
          }
        : {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: g.h1,
            description: g.description,
            url,
            datePublished: g.published,
            about: {
              "@type": "SoftwareApplication",
              name: "Shutap",
              applicationCategory: "EntertainmentApplication",
              operatingSystem: "Web",
              url: SITE_URL,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            },
          };
    const head = {
      meta: [
        { title: g.title },
        { name: "description", content: g.description },
        { property: "og:title", content: g.title },
        { property: "og:description", content: g.description },
        { property: "og:type", content: g.kind !== "tool" ? "article" : "website" },
        { property: "og:url", content: url },
        ...ogImageMeta(),
        { name: "twitter:title", content: g.title },
        { name: "twitter:description", content: g.description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(jsonLd) },
        ...(g.faq?.length
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: g.faq.map((f) => ({
                    "@type": "Question",
                    name: f.q,
                    acceptedAnswer: { "@type": "Answer", text: f.a },
                  })),
                }),
              },
            ]
          : []),
        breadcrumbScript([
          { name: "Guides", path: "/guides" },
          ...(g.topic ? [{ name: getTopic(g.topic)?.label ?? g.topic, path: topicPath(g.topic) }] : []),
          { name: g.h1, path },
        ]),
      ],
    };
    return { slug: g.slug, head }
  })

export const topicHead = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ topic: z.string().max(80) }).parse(d))
  .handler(async ({ data }) => {
    const t = getTopic(data.topic)
    if (!t || guidesInTopic(t.id).length === 0) return null
    const path = topicPath(t.id);
    const url = `${SITE_URL}${path}`;
    const list = guidesInTopic(t.id);
    const head = {
      meta: [
        { title: t.title },
        { name: "description", content: t.description },
        { property: "og:title", content: t.title },
        { property: "og:description", content: t.description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...ogImageMeta(),
        { name: "twitter:title", content: t.title },
        { name: "twitter:description", content: t.description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: t.label,
            description: t.description,
            url,
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: list.length,
              itemListElement: list.map((g, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: `${SITE_URL}${guidePath(g.slug)}`,
                name: g.h1,
              })),
            },
          }),
        },
        breadcrumbScript([
          { name: "Guides", path: "/guides" },
          { name: t.label, path },
        ]),
      ],
    };
    return { topic: t.id, head }
  })

const GUIDES_PATH = "/guides";
const GUIDES_TITLE = "Video Ideas for Small Businesses and Realtors: Guides | Shutap";
const GUIDES_DESCRIPTION =
  "Guides for small business owners and real estate agents who post short videos: video ideas, why views are low, hooks and funny scripts, plus funny toasts and jokes.";

export const guidesIndexHead = createServerFn({ method: 'GET' }).handler(async () => ({
    meta: [
      { title: GUIDES_TITLE },
      { name: "description", content: GUIDES_DESCRIPTION },
      { property: "og:title", content: GUIDES_TITLE },
      { property: "og:description", content: GUIDES_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}${GUIDES_PATH}` },
      ...ogImageMeta(),
      { name: "twitter:title", content: GUIDES_TITLE },
      { name: "twitter:description", content: GUIDES_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}${GUIDES_PATH}` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Shutap Humor Amplifier Lab guides",
          description: GUIDES_DESCRIPTION,
          url: `${SITE_URL}${GUIDES_PATH}`,
          hasPart: [{
            "@type": "WebPage",
            name: "Shutap Bits",
            url: `${SITE_URL}/bits`,
          }, ...GUIDES.map((g) => ({
            "@type": "WebPage",
            name: g.h1,
            url: `${SITE_URL}${guidePath(g.slug)}`,
          }))],
        }),
      },
      breadcrumbScript([{ name: "Guides", path: GUIDES_PATH }]),
    ],
  }))

export const funniestHead = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => Slug.parse(d))
  .handler(async ({ data }) => {
    const e = getFunniest(data.slug)
    if (!e) return null
    const path = funniestPath(e.slug);
    const url = `${SITE_URL}${path}`;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: e.h1,
      description: e.description,
      abstract: e.answer,
      url,
      datePublished: e.published,
      dateModified: e.updated ?? e.published,
      about: { "@type": "Person", name: e.pick.name, description: e.pick.role },
      mentions: e.runnersUp.map((p) => ({ "@type": "Person", name: p.name })),
      citation: e.sources.map((s) => ({
        "@type": "CreativeWork",
        name: s.label,
        url: s.url,
        publisher: { "@type": "Organization", name: s.publisher },
        ...(s.date ? { datePublished: s.date } : {}),
      })),
      author: { "@type": "Organization", name: "Shutap", url: SITE_URL },
      publisher: { "@type": "Organization", name: "Shutap", url: SITE_URL },
    };
    const head = {
      meta: [
        { title: e.title },
        { name: "description", content: e.description },
        { property: "og:title", content: e.title },
        { property: "og:description", content: e.description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        ...ogImageMeta(),
        { name: "twitter:title", content: e.title },
        { name: "twitter:description", content: e.description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(jsonLd) },
        ...(e.faq.length
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: e.faq.map((f) => ({
                    "@type": "Question",
                    name: f.q,
                    acceptedAnswer: { "@type": "Answer", text: f.a },
                  })),
                }),
              },
            ]
          : []),
        breadcrumbScript([
          { name: "The funniest", path: FUNNIEST_HUB },
          { name: e.h1, path },
        ]),
      ],
    };
    return { slug: e.slug, head }
  })

const FUNNIEST_TITLE = "The Funniest People in the World, and Their Techniques | Shutap";
const FUNNIEST_DESCRIPTION =
  "From the Shutap Humor Amplifier Lab: who is the funniest president, billionaire, actor, philosopher and more, according to the people who rank them, and the techniques you can take from each to make your own joke or story funnier.";

export const funniestIndexHead = createServerFn({ method: 'GET' }).handler(async () => ({
    meta: [
      { title: FUNNIEST_TITLE },
      { name: "description", content: FUNNIEST_DESCRIPTION },
      // An empty hub is thin content: keep it out of the index until the first entry ships.
      ...(FUNNIEST.length === 0 ? [{ name: "robots", content: "noindex, follow" }] : []),
      { property: "og:title", content: FUNNIEST_TITLE },
      { property: "og:description", content: FUNNIEST_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}${FUNNIEST_HUB}` },
      ...ogImageMeta(),
      { name: "twitter:title", content: FUNNIEST_TITLE },
      { name: "twitter:description", content: FUNNIEST_DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}${FUNNIEST_HUB}` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "The funniest people in the world, and their techniques",
          description: FUNNIEST_DESCRIPTION,
          url: `${SITE_URL}${FUNNIEST_HUB}`,
          hasPart: FUNNIEST.map((e) => ({
            "@type": "Article",
            headline: e.h1,
            url: `${SITE_URL}${funniestPath(e.slug)}`,
          })),
        }),
      },
      breadcrumbScript([{ name: "The funniest", path: FUNNIEST_HUB }]),
    ],
  }))
