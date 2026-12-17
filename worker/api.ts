type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };
type Handler = (request: Request, env: Env) => Response | Promise<Response>;
type Route = Record<string, unknown>;

const modules = import.meta.glob<Route>("../src/pages/_api/**/*.{ts,tsx}", {
  eager: true,
});
const routes = Object.entries(modules)
  .map(([file, handlers]) => {
    const source = file
      .replace("../src/pages/_api", "")
      .replace(/\.tsx?$/, "")
      .replace(/\[\.\.\.(\w+)\]/g, ":$1*")
      .replace(/\[(\w+)\]/g, ":$1");
    return { source, pattern: new URLPattern({ pathname: source }), handlers };
  })
  .sort(
    (a, b) =>
      Number(a.source.includes(":")) - Number(b.source.includes(":")) ||
      b.source.length - a.source.length,
  );

/** Dispatches the same file-based API routes as the documentation server. */
export function handleApi(request: Request, env: Env) {
  const route = routes.find(({ pattern }) => pattern.test(request.url));
  if (!route) return undefined;
  const handler = route.handlers[request.method] ?? route.handlers.default;
  if (typeof handler === "function") return (handler as Handler)(request, env);
  return new Response(null, {
    status: 405,
    headers: {
      Allow: Object.keys(route.handlers)
        .filter((key) => /^[A-Z]+$/.test(key))
        .join(", "),
    },
  });
}
