// Vite's import.meta.glob skips dot directories, so a route under
// _api/.well-known/ is never registered and vercel.ts rewrites never fire
// before Vocs's catch-all. Match the segment dynamically instead.
import * as ApiCatalog from "../api/api-catalog";

function isWellKnown(request: Request) {
  return new URL(request.url).pathname === "/.well-known/api-catalog";
}

export function GET(request: Request) {
  if (!isWellKnown(request)) return new Response("Not Found", { status: 404 });
  return ApiCatalog.GET();
}

export function HEAD(request: Request) {
  if (!isWellKnown(request)) return new Response(null, { status: 404 });
  return ApiCatalog.HEAD();
}
