import type { Category, Endpoint, Service } from "./data/registry";

export const MPP_PROXY_MANIFEST_URL = "https://mpp.tempo.xyz/.well-known/mpp";

/** Fetches the proxy's live discovery manifest, rejecting a malformed or empty one. */
export async function fetchMppProxyManifest(): Promise<unknown> {
  const response = await fetch(MPP_PROXY_MANIFEST_URL, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`${MPP_PROXY_MANIFEST_URL} returned ${response.status}`);
  }
  const manifest: unknown = await response.json();
  parseProxyManifest(manifest);
  return manifest;
}

type CatalogService = Service & Record<string, unknown>;

export type ServicesCatalog = {
  version: number;
  services: CatalogService[];
};

type ProxyManifest = {
  services: Array<{
    domain: string;
    id: string;
    manifest: {
      categories: string[];
      description: string;
      docs?: Service["docs"];
      endpoints: Endpoint[];
      methods: Service["methods"];
      name: string;
    };
  }>;
};

const CATEGORIES = new Set<Category>([
  "ai",
  "blockchain",
  "compute",
  "data",
  "media",
  "search",
  "social",
  "storage",
  "web",
]);
const SERVICE_ID = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** Curated catalog fields for a proxy service, which its discovery manifest lacks. */
export type MppProxyMetadata = Pick<
  Service,
  | "id"
  | "url"
  | "icon"
  | "integration"
  | "tags"
  | "status"
  | "docs"
  | "provider"
>;

/**
 * Replaces a catalog's proxy services with entries holding only their curated metadata, so a
 * merge with a manifest derives every other field from that manifest rather than from an
 * earlier merge. Placeholders fix the published key order; the merge fills them.
 */
export function withMppProxyMetadata(
  catalog: ServicesCatalog,
  metadata: readonly MppProxyMetadata[],
): ServicesCatalog {
  return {
    ...catalog,
    services: [
      ...catalog.services.filter((service) => !isTempoProxyService(service)),
      ...metadata.map(
        (meta) =>
          ({
            id: meta.id,
            name: meta.id,
            url: meta.url,
            serviceUrl: "https://" + meta.id + ".mpp.tempo.xyz",
            description: "",
            ...(meta.icon ? { icon: meta.icon } : {}),
            categories: [],
            integration: meta.integration,
            tags: meta.tags,
            status: meta.status ?? "active",
            ...(meta.docs ? { docs: meta.docs } : {}),
            methods: {},
            realm: "mpp.tempo.xyz",
            endpoints: [],
            ...(meta.provider ? { provider: meta.provider } : {}),
          }) as CatalogService,
      ),
    ],
  };
}

/** Replaces manually copied proxy entries with the proxy's canonical discovery manifest. */
export function mergeMppProxyCatalog(
  catalog: ServicesCatalog,
  value: unknown,
): ServicesCatalog {
  const manifest = parseProxyManifest(value);
  const metadata = new Map(
    catalog.services.map((service) => [service.id, service]),
  );
  const nonProxyServices = catalog.services.filter(
    (service) => !isTempoProxyService(service),
  );
  // A reviewed listing keeps its ID if the proxy starts serving a service with the same one.
  const listed = new Set(nonProxyServices.map((service) => service.id));
  const proxyServices = manifest.services.flatMap((entry) => {
    if (listed.has(entry.id)) return [];
    const existing = metadata.get(entry.id);
    const serviceUrl = `https://${entry.domain}`;
    // The manifest's links win; the catalog's fill the gaps (such as llmsTxt).
    const docs =
      existing?.docs || entry.manifest.docs
        ? { ...existing?.docs, ...entry.manifest.docs }
        : undefined;
    const endpoints = entry.manifest.endpoints.map((endpoint) => ({
      ...endpoint,
      payment: endpoint.payment
        ? {
            ...endpoint.payment,
            ...(endpoint.payment.method === "tempo" &&
            endpoint.payment.decimals === undefined
              ? { decimals: 6 }
              : {}),
          }
        : null,
    }));

    return [
      {
        ...existing,
        id: entry.id,
        name: entry.manifest.name,
        url: existing?.url ?? docs?.homepage ?? serviceUrl,
        serviceUrl,
        description: entry.manifest.description,
        categories: entry.manifest.categories.filter(
          (category): category is Category =>
            CATEGORIES.has(category as Category),
        ),
        integration: existing?.integration ?? "third-party",
        tags: [
          ...new Set([...(existing?.tags ?? []), ...entry.manifest.categories]),
        ],
        status: existing?.status ?? "active",
        docs,
        methods: entry.manifest.methods,
        realm: "mpp.tempo.xyz",
        endpoints,
        provider:
          existing?.provider ??
          ({
            name: entry.manifest.name,
            url: docs?.homepage ?? serviceUrl,
          } as const),
        // All proxy services use the shared MACH-enabled charge methods.
        supportsMACH: true,
      } satisfies CatalogService,
    ];
  });

  return { ...catalog, services: [...nonProxyServices, ...proxyServices] };
}

function isTempoProxyService(service: Service): boolean {
  if (!service.serviceUrl) return false;
  try {
    const hostname = new URL(service.serviceUrl).hostname;
    return hostname === "mpp.tempo.xyz" || hostname.endsWith(".mpp.tempo.xyz");
  } catch {
    return false;
  }
}

/** A route path the site and health probes can join to the service URL. */
function isRelativePath(path: unknown): boolean {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\")
  );
}

/** Documentation links, when present, are HTTPS URLs without credentials, as the site and health probes require. */
function isDocs(docs: unknown): boolean {
  if (docs === undefined) return true;
  if (!docs || typeof docs !== "object" || Array.isArray(docs)) return false;
  return Object.values(docs).every((link) => {
    if (typeof link !== "string" || !URL.canParse(link)) return false;
    const url = new URL(link);
    return url.protocol === "https:" && !url.username && !url.password;
  });
}

/** A payment amount, when present, is an integer in base units, as the price displays and health probes read it. */
function isPaymentAmount(endpoint: { payment?: unknown }): boolean {
  const payment = endpoint.payment;
  if (payment === undefined || payment === null) return true;
  if (typeof payment !== "object") return false;
  const amount = (payment as { amount?: unknown }).amount;
  return (
    amount === undefined || (typeof amount === "string" && /^\d+$/.test(amount))
  );
}

function parseProxyManifest(value: unknown): ProxyManifest {
  if (!value || typeof value !== "object") {
    throw new Error("MPP proxy manifest must be an object");
  }
  const services = (value as { services?: unknown }).services;
  if (!Array.isArray(services) || services.length === 0) {
    throw new Error("MPP proxy manifest must contain services");
  }
  const ids = new Set<string>();
  for (const entry of services) {
    if (!entry || typeof entry !== "object")
      throw new Error("Invalid MPP proxy service");
    const candidate = entry as Record<string, unknown>;
    const manifest = candidate.manifest as Record<string, unknown> | undefined;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.domain !== "string" ||
      !manifest ||
      typeof manifest.name !== "string" ||
      typeof manifest.description !== "string" ||
      !Array.isArray(manifest.categories) ||
      !Array.isArray(manifest.endpoints) ||
      !manifest.methods ||
      typeof manifest.methods !== "object"
    ) {
      throw new Error("Invalid MPP proxy service");
    }
    if (
      !SERVICE_ID.test(candidate.id) ||
      candidate.domain !== `${candidate.id}.mpp.tempo.xyz` ||
      ids.has(candidate.id) ||
      !manifest.categories.every((category) => typeof category === "string") ||
      !manifest.endpoints.every(
        (endpoint) =>
          endpoint !== null &&
          typeof endpoint === "object" &&
          typeof (endpoint as { method?: unknown }).method === "string" &&
          isRelativePath((endpoint as { path?: unknown }).path) &&
          isPaymentAmount(endpoint as { payment?: unknown }),
      ) ||
      !isDocs(manifest.docs)
    ) {
      throw new Error("Invalid MPP proxy service");
    }
    ids.add(candidate.id);
  }
  return value as ProxyManifest;
}
