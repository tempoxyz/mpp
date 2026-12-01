const DOC_DISCOVERY_LINK_VALUE = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/mcp.json>; rel="describedby"; type="application/json"',
  '</.well-known/agent-skills/index.json>; rel="describedby"; type="application/json"',
  '</llms.txt>; rel="alternate"; type="text/plain"',
  '</llms-full.txt>; rel="alternate"; type="text/plain"',
].join(", ");

const OPENAPI_DISCOVERY_LINK_VALUE = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/mcp.json>; rel="describedby"; type="application/json"',
  '</.well-known/agent-skills/index.json>; rel="describedby"; type="application/json"',
].join(", ");

const MPP_SERVICES_MCP_WORKER_ORIGIN =
  process.env.MPP_SERVICES_MCP_WORKER_ORIGIN?.replace(/\/+$/, "");

if (
  !MPP_SERVICES_MCP_WORKER_ORIGIN &&
  process.env.VERCEL_ENV === "production"
) {
  throw new Error(
    "MPP_SERVICES_MCP_WORKER_ORIGIN is required for production Vercel builds",
  );
}

const REWRITES = [
  // The static public/.well-known/api-catalog file and the _api/.well-known
  // route both 404 in production, so serve the catalog from its API route.
  rewriteRule("/.well-known/api-catalog", "/api/api-catalog"),
  ...(MPP_SERVICES_MCP_WORKER_ORIGIN
    ? [
        rewriteRule(
          "/mcp/services",
          `${MPP_SERVICES_MCP_WORKER_ORIGIN}/mcp/services`,
        ),
        rewriteRule(
          "/mcp/services/:path*",
          `${MPP_SERVICES_MCP_WORKER_ORIGIN}/mcp/services`,
        ),
      ]
    : []),
];

const CONTENT_NEGOTIATION_HEADERS = [header("Vary", "Accept, User-Agent")];

const API_CATALOG_HEADERS = [
  header("Access-Control-Allow-Origin", "*"),
  header("Cache-Control", "public, max-age=300"),
  header(
    "Content-Type",
    'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
  ),
  header(
    "Link",
    '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  ),
  header("X-Content-Type-Options", "nosniff"),
];

const CACHE_HEADERS = [
  header("Cache-Control", "public, max-age=300"),
  header("X-Content-Type-Options", "nosniff"),
];

const STATIC_ASSET_CACHE_HEADERS = [
  header(
    "Cache-Control",
    "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
  ),
];

const STATIC_ASSET_SOURCES = [
  "/playground/fonts/:path*",
  "/fonts/:path*",
  "/icons/:path*",
  "/lottie/:path*",
  "/marketing/:path*",
  "/vendor/:path*",
];

const DOC_SECTIONS = [
  "advanced",
  "blog",
  "extensions",
  "guides",
  "intents",
  "overview",
  "partner-integrations",
  "payment-methods",
  "protocol",
  "quickstart",
  "sdk",
  "services",
  "tools",
  "use-cases",
];

const DOC_STANDALONE_PAGES = ["/brand", "/faq", "/governance", "/mpp-vs-x402"];

const DISCOVERY_PAGE_SOURCES = [
  "/",
  ...DOC_STANDALONE_PAGES,
  ...DOC_SECTIONS.flatMap((section) => [`/${section}`, `/${section}/:path*`]),
];

export const config = {
  headers: [
    headerRule("/.well-known/api-catalog", API_CATALOG_HEADERS),
    headerRule("/.well-known/:path*", [
      header("Access-Control-Allow-Origin", "*"),
      ...CACHE_HEADERS,
    ]),
    headerRule("/robots.txt", CACHE_HEADERS),
    headerRule("/rss.xml", [
      header("Content-Type", "application/rss+xml; charset=utf-8"),
      ...CACHE_HEADERS,
    ]),
    headerRule("/services/catalog.json", [
      header(
        "Cache-Control",
        "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      ),
    ]),
    // The playgrounds' content-hashed assets (scripts/copy-playground.ts).
    headerRule("/playground/assets/:path*", [
      header("Cache-Control", "public, max-age=31536000, immutable"),
    ]),
    ...STATIC_ASSET_SOURCES.map((source) =>
      headerRule(source, STATIC_ASSET_CACHE_HEADERS),
    ),
    headerRule("/openapi.json", [header("Link", OPENAPI_DISCOVERY_LINK_VALUE)]),
    ...DISCOVERY_PAGE_SOURCES.map((source) =>
      headerRule(source, [
        header("Link", DOC_DISCOVERY_LINK_VALUE),
        ...CONTENT_NEGOTIATION_HEADERS,
      ]),
    ),
    // Content-hashed service logos (scripts/build-logos.ts). Last, so it wins
    // over the /services/:path* rule above.
    headerRule("/services/logos/:path*", [
      header("Cache-Control", "public, max-age=31536000, immutable"),
      header("Vary", "Accept-Encoding"),
    ]),
  ],
  rewrites: REWRITES,
  redirects: [
    {
      source: "/index",
      destination: "/",
      permanent: true,
    },
    {
      source: "/openapi.json",
      destination: "/api/openapi.json",
      permanent: false,
    },
    {
      source: "/:path(.*)",
      has: [{ type: "host", value: "mpp.tempo.xyz" }],
      destination: "https://mpp.dev/:path",
      permanent: true,
    },
  ],
};

function header(key, value) {
  return { key, value };
}

function headerRule(source, headers) {
  return { source, headers };
}

function rewriteRule(source, destination) {
  return { source, destination };
}
