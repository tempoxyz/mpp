import build from "../dist/cloudflare/routes.json";
import * as Redirects from "../node_modules/vocs/dist/internal/redirects.js";

const redirects = Redirects.from(build.redirects);
const headers = build.headers.map((rule) => ({
  pattern: new URLPattern({ pathname: rule.source }),
  headers: rule.headers,
}));

/** Preserves the site's Vercel and Vocs redirects, including query strings. */
export function redirect(url: URL) {
  if (["mpp.tempo.xyz", "www.mpp.dev"].includes(url.hostname)) {
    const target = new URL(url);
    target.hostname = "mpp.dev";
    return Response.redirect(target, 308);
  }
  const result = Redirects.resolve(url.pathname, redirects);
  if (!result) return undefined;
  const target = new URL(
    Redirects.appendSearch(result.destination, url.search),
    url.origin,
  );
  return target.href === url.href
    ? undefined
    : Response.redirect(target, result.status);
}

/** Applies the existing discovery and cache headers to the final response. */
export function withHeaders(request: Request, response: Response) {
  const result = new Response(response.body, response);
  for (const rule of headers) {
    if (!rule.pattern.test(request.url)) continue;
    for (const { key, value } of rule.headers) result.headers.set(key, value);
  }
  return result;
}
