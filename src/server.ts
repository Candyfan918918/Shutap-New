import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

// Cloudflare puts the visitor's city and state on `request.cf`, which the app
// can't always reach. For server-function calls (where visits are recorded),
// copy those two values into headers the visit tracker reads. Location only,
// never the IP address. Any failure leaves the request untouched.
function withGeoHeaders(request: Request): Request {
  try {
    if (request.method !== "POST") return request;
    const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
    const city = typeof cf?.city === "string" ? cf.city : "";
    const region =
      typeof cf?.regionCode === "string"
        ? cf.regionCode
        : typeof cf?.region === "string"
          ? cf.region
          : "";
    const sent =
      request.headers.has("x-shutap-geo-city") || request.headers.has("x-shutap-geo-region");
    if (!city && !region && !sent) return request;
    // a browser can't set these itself
    const headers = new Headers(request.headers);
    headers.delete("x-shutap-geo-city");
    headers.delete("x-shutap-geo-region");
    if (city) headers.set("x-shutap-geo-city", encodeURIComponent(city.slice(0, 80)));
    if (region) headers.set("x-shutap-geo-region", encodeURIComponent(region.slice(0, 80)));
    return new Request(request, { headers });
  } catch {
    return request;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(withGeoHeaders(request), env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
