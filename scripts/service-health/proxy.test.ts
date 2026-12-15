import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { mppProxyServices } from "../../schemas/services.ts";
import { mppProbes } from "./checks.ts";
import { mppProxyHealthServices } from "./proxy.ts";

// A trimmed copy of the proxy's manifest keeps these tests independent of live proxy changes.
const manifest = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, "../fixtures/mpp-proxy-manifest.json"),
    "utf8",
  ),
) as { services: Array<{ id: string }> };
const served = new Set(manifest.services.map((entry) => entry.id));
const metadata = mppProxyServices.filter((meta) => served.has(meta.id));

describe("mppProxyHealthServices", () => {
  const services = mppProxyHealthServices(metadata, manifest);

  it("covers every proxy service in the manifest", () => {
    expect(services).toHaveLength(manifest.services.length);
    expect(
      services.every((service) =>
        service.serviceUrl.endsWith(".mpp.tempo.xyz"),
      ),
    ).toBe(true);
  });

  it("keeps the safe POST fixtures for firecrawl and rpc", () => {
    const probes = services.flatMap(mppProbes);
    const search = probes.find(
      (probe) =>
        probe.service === "firecrawl" && probe.target === "POST /v2/search",
    );
    const rpc = probes.find(
      (probe) => probe.service === "rpc" && probe.target === "POST /",
    );
    expect(search?.skip).toBeUndefined();
    expect(search?.payment).toBeDefined();
    expect(JSON.parse(search?.body ?? "{}")).toMatchObject({
      query: "Machine Payments Protocol",
    });
    expect(rpc?.skip).toBeUndefined();
    expect(JSON.parse(rpc?.body ?? "{}")).toMatchObject({
      method: "eth_chainId",
    });
  });

  it("probes concrete paid GET routes without fixtures", () => {
    const probes = services.flatMap(mppProbes);
    const kicks = probes.find(
      (probe) =>
        probe.service === "kicksdb" &&
        probe.target === "GET /v3/stockx/products",
    );
    expect(kicks?.skip).toBeUndefined();
    expect(kicks?.payment).toBeDefined();
  });

  it("flags a health-check fixture for a route the proxy does not serve", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const rpc = mppProxyHealthServices(
      [
        {
          id: "rpc",
          url: "https://rpc.tempo.xyz",
          integration: "first-party",
          tags: [],
          healthChecks: { "POST /typo": { body: {} } },
        },
      ],
      manifest,
    ).find((service) => service.id === "rpc");
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('health check for "POST /typo"'),
    );
    expect(rpc?.endpoints.map((endpoint) => endpoint.route)).toEqual([
      "POST /",
    ]);
    warn.mockRestore();
  });
});
