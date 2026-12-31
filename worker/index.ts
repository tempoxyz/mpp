import build from "../dist/cloudflare/routes.json";
import { serveAsset } from "./assets.js";
import { redirect, withHeaders } from "./routes.js";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };

const apiPatterns = build.apiPatterns.map(
  (pathname: string) => new URLPattern({ pathname }),
);
let api: Promise<typeof import("./api.js")> | undefined;
let mcp: Promise<typeof import("./mcp.js")> | undefined;

/** Runs API routes before the static documentation asset binding. */
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    let response = redirect(url);
    if (
      !response &&
      /^(GET|HEAD)$/.test(request.method) &&
      /^\/playground\/(assets|fonts)\//.test(url.pathname)
    ) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) response = asset;
      else await asset.body?.cancel();
    }
    if (!response && url.pathname === "/api/mcp") {
      mcp ??= import("./mcp.js");
      response = await (await mcp).handleMcp(request, env.ASSETS);
    }
    if (
      !response &&
      apiPatterns.some((pattern: URLPattern) => pattern.test(request.url))
    ) {
      api ??= import("./api.js");
      response = await (await api).handleApi(request, env);
    }
    response ??= /^(GET|HEAD)$/.test(request.method)
      ? await serveAsset(request, env.ASSETS)
      : new Response("Not Found", { status: 404 });
    return withHeaders(request, response);
  },
};
