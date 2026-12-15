/**
 * Generates the service catalog, schemas, and llms.txt from schemas/services.ts
 * and the MPP proxy's live discovery manifest (saved to schemas/mpp-proxy.json),
 * and publishes the agent skills in skills/ under /.well-known/agent-skills/.
 *
 * Usage: node scripts/generate-discovery.ts
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import {
  type EndpointDef,
  HTTP_METHODS,
  type HttpMethod,
  MPP_REALM,
  type MppProxyServiceDef,
  mppProxyServices,
  type ServiceDef,
  services,
} from "../schemas/services.ts";
import {
  fetchMppProxyManifest,
  mergeMppProxyCatalog,
  type ServicesCatalog,
  withMppProxyMetadata,
} from "../src/mpp-proxy-catalog.ts";

const SCHEMAS_DIR = resolve(import.meta.dirname, "../schemas");
const MPP_PROXY_SNAPSHOT = resolve(SCHEMAS_DIR, "mpp-proxy.json");
const OUTPUT_FULL = resolve(SCHEMAS_DIR, "discovery.json");
const OUTPUT_EXAMPLE = resolve(SCHEMAS_DIR, "discovery.example.json");
const OUTPUT_LLMS_TXT = resolve(
  import.meta.dirname,
  "../public/services/llms.txt",
);
const OUTPUT_PUBLIC_CATALOG = resolve(
  import.meta.dirname,
  "../public/services/catalog.json",
);
const SKILLS_DIR = resolve(import.meta.dirname, "../skills");
const OUTPUT_AGENT_SKILLS = resolve(
  import.meta.dirname,
  "../public/.well-known/agent-skills",
);
const AGENT_SKILLS_SCHEMA =
  "https://schemas.agentskills.io/discovery/0.2.0/schema.json";

/** Services included in the slim example (covers fixed, dynamic, free, and mixed intents) */
const EXAMPLE_IDS = new Set(["exa", "openrouter", "storage"]);

const SERVICE_ID_RE = /^[a-z0-9-]+$/;
const NUMERIC_RE = /^\d+$/;

const VALID_METHODS: ReadonlySet<string> = new Set<string>(HTTP_METHODS);

export function parseRoute(route: string): {
  method: HttpMethod;
  path: string;
} {
  const spaceIdx = route.indexOf(" ");
  if (spaceIdx === -1) {
    throw new Error(`Invalid route "${route}": expected "METHOD /path"`);
  }
  const method = route.slice(0, spaceIdx);
  const path = route.slice(spaceIdx + 1);
  if (!VALID_METHODS.has(method)) {
    throw new Error(
      `Invalid HTTP method "${method}" in route "${route}". Valid: ${HTTP_METHODS.join(", ")}`,
    );
  }
  if (!path.startsWith("/")) {
    throw new Error(
      `Invalid path "${path}" in route "${route}": must start with "/"`,
    );
  }
  return { method: method as HttpMethod, path };
}

export function buildEndpointDocs(
  docsBase: string | undefined,
  method: string,
  path: string,
  explicit: string | false | undefined,
): string | undefined {
  if (explicit === false) return undefined;
  if (typeof explicit === "string") return explicit;
  if (!docsBase) return undefined;
  return `${docsBase}?topic=${encodeURIComponent(`${method} ${path}`)}`;
}

// Return types are Record<string, unknown> (not typed interfaces) because the
// output is immediately serialized to JSON. The JSON schema is the contract;
// adding mirror interfaces here would be redundant maintenance.
export function buildPayment(
  ep: EndpointDef,
  svc: ServiceDef,
): Record<string, unknown> | null {
  if (!ep.amount && !ep.dynamic) return null;

  const base: Record<string, unknown> = {
    intent: ep.intent ?? svc.intent,
    method: svc.payments[0].method,
    currency: svc.payments[0].currency,
    decimals: svc.payments[0].decimals,
    description: ep.desc,
  };

  if (ep.dynamic) {
    const dyn: Record<string, unknown> = { ...base, dynamic: true };
    if (ep.amountHint) dyn.amountHint = ep.amountHint;
    return dyn;
  }

  const payment: Record<string, unknown> = { ...base, amount: ep.amount };
  if (ep.unitType) payment.unitType = ep.unitType;
  return payment;
}

export function validateServices(svcs: ServiceDef[]): void {
  const seenIds = new Set<string>();
  for (const svc of svcs) {
    // Unique service IDs
    if (seenIds.has(svc.id)) {
      throw new Error(`Duplicate service ID: "${svc.id}"`);
    }
    seenIds.add(svc.id);

    // ID must match schema pattern (lowercase alphanumeric + hyphens)
    if (!SERVICE_ID_RE.test(svc.id)) {
      throw new Error(
        `Invalid service ID "${svc.id}": must match ${SERVICE_ID_RE}`,
      );
    }

    // Must have at least one endpoint
    if (svc.endpoints.length === 0) {
      throw new Error(`Service "${svc.id}" has no endpoints`);
    }

    // Validate each endpoint
    const seenRoutes = new Set<string>();
    for (const ep of svc.endpoints) {
      // Unique routes within a service
      if (seenRoutes.has(ep.route)) {
        throw new Error(
          `Duplicate endpoint route "${ep.route}" in service "${svc.id}"`,
        );
      }
      seenRoutes.add(ep.route);

      // Route must parse cleanly (valid method + path)
      parseRoute(ep.route);

      // amount and dynamic are mutually exclusive
      if (ep.amount && ep.dynamic) {
        throw new Error(
          `Endpoint "${ep.route}" in service "${svc.id}" has both amount and dynamic`,
        );
      }

      // amountHint requires dynamic
      if (ep.amountHint && !ep.dynamic) {
        throw new Error(
          `Endpoint "${ep.route}" in service "${svc.id}" has amountHint without dynamic: true`,
        );
      }

      // amount must be a numeric string (base units)
      if (ep.amount !== undefined && !NUMERIC_RE.test(ep.amount)) {
        throw new Error(
          `Invalid amount "${ep.amount}" for "${ep.route}" in service "${svc.id}": must be a numeric string`,
        );
      }
    }

    // url must look like a URL
    if (!svc.url.startsWith("https://")) {
      throw new Error(`Service "${svc.id}" url must start with https://`);
    }

    // serviceUrl must look like a URL
    if (!svc.serviceUrl.startsWith("https://")) {
      throw new Error(
        `Service "${svc.id}" serviceUrl must start with https://`,
      );
    }
  }
}

export function buildService(svc: ServiceDef): Record<string, unknown> {
  // Collect intents from paid endpoints
  const intents = new Set<string>();
  for (const ep of svc.endpoints) {
    if (ep.amount || ep.dynamic) {
      intents.add(ep.intent ?? svc.intent);
    }
  }
  if (intents.size === 0) intents.add(svc.intent);

  const entry: Record<string, unknown> = {
    id: svc.id,
    name: svc.name,
    url: svc.url,
    serviceUrl: svc.serviceUrl,
    description: svc.description,
  };
  if (svc.icon) entry.icon = svc.icon;
  entry.categories = svc.categories;
  entry.integration = svc.integration;
  entry.tags = svc.tags;
  entry.status = svc.status ?? "active";
  if (svc.docs) entry.docs = svc.docs;
  // The Tempo proxy enables MACH on its shared charge methods.
  if (svc.realm === MPP_REALM) entry.supportsMACH = true;
  const methods: Record<string, { intents: string[]; assets: string[] }> = {};
  // A method may accept several assets, listed in the service's preference order.
  for (const pm of svc.payments) {
    const existing = methods[pm.method];
    if (existing) {
      if (!existing.assets.includes(pm.currency)) {
        existing.assets.push(pm.currency);
      }
      continue;
    }
    methods[pm.method] = {
      intents: [...intents].sort(),
      assets: [pm.currency],
    };
  }
  entry.methods = methods;
  entry.realm = svc.realm;
  if (svc.provider) entry.provider = svc.provider;

  entry.endpoints = svc.endpoints.map((ep) => {
    const { method, path: routePath } = parseRoute(ep.route);

    const endpoint: Record<string, unknown> = {
      method,
      path: routePath,
      description: ep.desc,
      payment: buildPayment(ep, svc),
    };

    const docs = buildEndpointDocs(svc.docsBase, method, routePath, ep.docs);
    if (docs) endpoint.docs = docs;

    return endpoint;
  });

  return entry;
}

/** Reads the MPP proxy manifest the last `pnpm generate:discovery` fetched. */
export function readMppProxySnapshot(): unknown {
  return JSON.parse(readFileSync(MPP_PROXY_SNAPSHOT, "utf8"));
}

/**
 * Fetches the MPP proxy's live manifest. Offline or during a proxy blip, falls back to the copy
 * the last successful run saved, so a local `pnpm dev` keeps working; a fresh checkout fails.
 */
export async function readLiveMppProxyManifest(): Promise<unknown> {
  try {
    const manifest = await fetchMppProxyManifest();
    writeJson(MPP_PROXY_SNAPSHOT, manifest);
    return manifest;
  } catch (error) {
    if (!existsSync(MPP_PROXY_SNAPSHOT)) throw error;
    console.warn(
      `Could not fetch the MPP proxy manifest; using ${MPP_PROXY_SNAPSHOT} from the last run`,
      error,
    );
    return readMppProxySnapshot();
  }
}

function isMppProxyUrl(url: string): boolean {
  const hostname = new URL(url).hostname;
  return hostname === MPP_REALM || hostname.endsWith(`.${MPP_REALM}`);
}

/**
 * Builds the published catalog: services.ts entries, then every service in the
 * MPP proxy manifest, with endpoints and pricing from the manifest and the
 * remaining metadata from mppProxyServices.
 */
export function buildCatalog(
  svcs: ServiceDef[],
  proxyMetadata: MppProxyServiceDef[],
  proxyManifest: unknown,
): Record<string, unknown>[] {
  for (const svc of svcs) {
    if (isMppProxyUrl(svc.serviceUrl)) {
      throw new Error(
        `Service "${svc.id}" is served by the MPP proxy: list its metadata in mppProxyServices; endpoints come from the proxy's discovery manifest`,
      );
    }
  }

  const manifestIds = new Set(
    mergeMppProxyCatalog(
      { version: 1, services: [] },
      proxyManifest,
    ).services.map((service) => service.id),
  );
  const ids = new Set(svcs.map((svc) => svc.id));
  const seenProxyIds = new Set<string>();
  for (const meta of proxyMetadata) {
    // The proxy owns its service list: a service it stops serving drops out of the catalog
    // instead of failing every build until its metadata here is removed.
    if (!manifestIds.has(meta.id)) {
      console.warn(
        `mppProxyServices lists "${meta.id}", which the MPP proxy's discovery manifest does not serve`,
      );
    }
    if (seenProxyIds.has(meta.id)) {
      throw new Error(`Duplicate mppProxyServices ID: "${meta.id}"`);
    }
    seenProxyIds.add(meta.id);
  }
  // A reviewed services.ts entry wins over a proxy service that starts using its ID.
  const shared = [...manifestIds].filter((id) => ids.has(id));
  for (const id of shared) {
    console.warn(
      `Service ID "${id}" is used by both services.ts and the MPP proxy; keeping the services.ts entry`,
    );
  }
  const manifest = proxyManifest as { services: Array<{ id: string }> };
  const catalog = withMppProxyMetadata(
    {
      version: 1,
      services: svcs.map(buildService) as ServicesCatalog["services"],
    },
    proxyMetadata,
  );
  return mergeMppProxyCatalog(catalog, {
    ...manifest,
    services: manifest.services.filter((service) => !ids.has(service.id)),
  }).services;
}

export type AgentSkill = { name: string; content: Buffer };

/** Reads every skills/{name}/SKILL.md, sorted by name. */
export function readAgentSkills(): AgentSkill[] {
  return readdirSync(SKILLS_DIR)
    .filter((name) => existsSync(resolve(SKILLS_DIR, name, "SKILL.md")))
    .sort()
    .map((name) => ({
      name,
      content: readFileSync(resolve(SKILLS_DIR, name, "SKILL.md")),
    }));
}

/**
 * Builds the Agent Skills discovery index. Each digest is the sha256 of the
 * exact bytes published at the skill's url.
 */
export function buildAgentSkillsIndex(
  skills: AgentSkill[],
): Record<string, unknown> {
  return {
    $schema: AGENT_SKILLS_SCHEMA,
    skills: skills.map(({ name, content }) => ({
      name,
      type: "skill-md",
      description: frontmatterField(content.toString("utf8"), "description"),
      url: `/.well-known/agent-skills/${name}/SKILL.md`,
      digest: `sha256:${createHash("sha256").update(content).digest("hex")}`,
    })),
  };
}

function frontmatterField(skill: string, field: string): string {
  const frontmatter = skill.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
  const value = frontmatter?.match(new RegExp(`^${field}: (.+)$`, "m"))?.[1];
  if (!value) throw new Error(`Skill frontmatter is missing "${field}"`);
  return value.trim();
}

function writeAgentSkills(skills: AgentSkill[]): void {
  rmSync(OUTPUT_AGENT_SKILLS, { recursive: true, force: true });
  for (const { name, content } of skills) {
    const path = resolve(OUTPUT_AGENT_SKILLS, name, "SKILL.md");
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  writeJson(
    resolve(OUTPUT_AGENT_SKILLS, "index.json"),
    buildAgentSkillsIndex(skills),
  );
}

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

function buildLlmsTxt(allBuilt: Record<string, unknown>[]): string {
  const lines: string[] = [
    "# MPP Services",
    "",
    "> MPP-enabled APIs your agent or application can seamlessly use.",
    "> Docs: https://mpp.dev/overview",
    "> Full reference: https://mpp.dev/llms-full.txt",
    "",
    "## Tempo Wallet",
    "",
    "Tempo Wallet CLI is a command-line HTTP client with built-in MPP payment support.",
    "",
    "Install:",
    "  $ curl -fsSL https://tempo.xyz/install | bash",
    "",
    "Log in (connects your Tempo wallet):",
    "  $ tempo wallet login",
    "",
    "Make a request (payment handled automatically):",
    "  $ tempo request https://openai.mpp.tempo.xyz/v1/chat/completions \\",
    '    -X POST --json \'{"model":"gpt-4o","messages":[{"role":"user","content":"Hello"}]}\'',
    "",
    "Preview cost without paying:",
    "  $ tempo request --dry-run https://openai.mpp.tempo.xyz/v1/chat/completions",
    "",
    "## API",
    "",
    "Programmatically discover services:",
    "  GET https://mpp.dev/api/services",
    "",
    "Returns JSON with all services, endpoints, and pricing.",
    "",
    "## Services",
    "",
    // Slim service list to keep token count low (~1k tokens vs ~23k for full
    // discovery.json). Only includes fields needed for discovery; full endpoint
    // details, pricing, and methods are available via GET /api/services.
    "```json",
    JSON.stringify(
      allBuilt.map((s) => ({
        id: s.id,
        name: s.name,
        serviceUrl: s.serviceUrl,
        description: s.description,
        categories: s.categories,
      })),
    ),
    "```",
    "",
  ];

  return lines.join("\n");
}

async function generate(): Promise<void> {
  validateServices(services);

  const allBuilt = buildCatalog(
    services,
    mppProxyServices,
    await readLiveMppProxyManifest(),
  );

  // Full registry (checked in, used by API)
  writeJson(OUTPUT_FULL, { version: 1, services: allBuilt });

  // Static catalog used by the services UI to avoid a serverless cold start.
  writeJson(OUTPUT_PUBLIC_CATALOG, { version: 1, services: allBuilt });

  // Slim example (checked in, used by schema tests)
  const exampleServices = allBuilt.filter((s) =>
    EXAMPLE_IDS.has(s.id as string),
  );
  writeJson(OUTPUT_EXAMPLE, { version: 1, services: exampleServices });

  // llms.txt (served statically, overrides Vocs auto-generated version)
  mkdirSync(dirname(OUTPUT_LLMS_TXT), { recursive: true });
  writeFileSync(OUTPUT_LLMS_TXT, buildLlmsTxt(allBuilt));
  console.log(`Generated ${OUTPUT_LLMS_TXT} (${allBuilt.length} services)`);

  // Agent skills (served statically from the canonical skills/ directory)
  const skills = readAgentSkills();
  writeAgentSkills(skills);
  console.log(`Generated ${OUTPUT_AGENT_SKILLS} (${skills.length} skills)`);

  // Summary
  let totalEps = 0;
  let paidEps = 0;
  let dynamicEps = 0;
  let freeEps = 0;
  for (const svc of allBuilt) {
    for (const ep of svc.endpoints as Array<{
      payment?: { amount?: string } | null;
    }>) {
      totalEps++;
      if (!ep.payment) freeEps++;
      else if (ep.payment.amount === undefined) dynamicEps++;
      else paidEps++;
    }
  }
  console.log(
    `Generated ${OUTPUT_FULL} (${allBuilt.length} services, ${totalEps} endpoints)`,
  );
  console.log(
    `Generated ${OUTPUT_PUBLIC_CATALOG} (${allBuilt.length} services)`,
  );
  console.log(
    `Generated ${OUTPUT_EXAMPLE} (${exampleServices.length} services)`,
  );
  console.log(`  ${paidEps} paid, ${dynamicEps} dynamic, ${freeEps} free`);
}

// Tests and the service health check import this module; only a direct run generates.
if (process.argv[1] === import.meta.filename) await generate();
