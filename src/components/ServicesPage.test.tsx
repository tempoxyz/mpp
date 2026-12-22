import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import type { Category, Endpoint, Service } from "../data/registry";
import {
  allCategories,
  buildTryCommands,
  CATEGORY_LABELS,
  filterByBadges,
  formatPrice,
  orderServices,
  PAGE_SIZE,
  providerUrl,
  serviceBadges,
} from "./ServicesPage";

// ---------------------------------------------------------------------------
// formatPrice
// ---------------------------------------------------------------------------

describe("formatPrice", () => {
  const ep = (payment: Endpoint["payment"]): Endpoint => ({
    method: "GET",
    path: "/test",
    payment,
  });

  it("returns — when payment is null", () => {
    expect(formatPrice(ep(null))).toBe("—");
  });

  it("returns — when payment is undefined", () => {
    expect(formatPrice(ep(undefined))).toBe("—");
  });

  it("returns Varies when amount is missing", () => {
    expect(formatPrice(ep({ intent: "charge", method: "tempo" }))).toBe(
      "Varies",
    );
  });

  it("returns Varies when amount is empty string", () => {
    expect(
      formatPrice(ep({ intent: "charge", method: "tempo", amount: "" })),
    ).toBe("Varies");
  });

  it("formats integer dollar amounts", () => {
    expect(
      formatPrice(
        ep({
          intent: "charge",
          method: "tempo",
          amount: "5000000",
          decimals: 6,
        }),
      ),
    ).toBe("$5.00");
  });

  it("formats amounts >= $1 with 2 decimal places", () => {
    expect(
      formatPrice(
        ep({
          intent: "charge",
          method: "tempo",
          amount: "1500000",
          decimals: 6,
        }),
      ),
    ).toBe("$1.50");
  });

  it("formats sub-dollar amounts with trailing zeros stripped", () => {
    expect(
      formatPrice(
        ep({ intent: "charge", method: "tempo", amount: "1000", decimals: 6 }),
      ),
    ).toBe("$0.001");
  });

  it("formats sub-dollar amount of 0.0001", () => {
    expect(
      formatPrice(
        ep({ intent: "charge", method: "tempo", amount: "100", decimals: 6 }),
      ),
    ).toBe("$0.0001");
  });

  it("defaults decimals to 0 when not specified", () => {
    expect(
      formatPrice(ep({ intent: "charge", method: "tempo", amount: "10" })),
    ).toBe("$10.00");
  });

  it("returns — for NaN amount", () => {
    expect(
      formatPrice(ep({ intent: "charge", method: "tempo", amount: "abc" })),
    ).toBe("—");
  });

  it("formats zero amount as $0", () => {
    expect(
      formatPrice(
        ep({ intent: "charge", method: "tempo", amount: "0", decimals: 6 }),
      ),
    ).toBe("$0");
  });

  it("formats large amounts", () => {
    expect(
      formatPrice(
        ep({
          intent: "charge",
          method: "tempo",
          amount: "100000000",
          decimals: 6,
        }),
      ),
    ).toBe("$100.00");
  });
});

// ---------------------------------------------------------------------------
// allCategories
// ---------------------------------------------------------------------------

describe("allCategories", () => {
  const makeService = (categories?: Category[]): Service => ({
    id: "test",
    name: "Test",
    url: "https://test.com",
    categories,
    methods: {},
    endpoints: [],
  });

  it("returns categories when present", () => {
    expect(allCategories(makeService(["ai", "data"]))).toEqual(["ai", "data"]);
  });

  it("returns empty array when categories is undefined", () => {
    expect(allCategories(makeService(undefined))).toEqual([]);
  });

  it("returns empty array when categories is empty", () => {
    expect(allCategories(makeService([]))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// CATEGORY_LABELS
// ---------------------------------------------------------------------------

describe("CATEGORY_LABELS", () => {
  it("has a label for every Category value", () => {
    const categories: Category[] = [
      "ai",
      "blockchain",
      "compute",
      "data",
      "media",
      "search",
      "social",
      "storage",
      "web",
    ];
    for (const cat of categories) {
      expect(CATEGORY_LABELS[cat]).toBeDefined();
      expect(CATEGORY_LABELS[cat].length).toBeGreaterThan(0);
    }
  });

  it("labels are human-readable", () => {
    expect(CATEGORY_LABELS.ai).toBe("AI");
    expect(CATEGORY_LABELS.blockchain).toBe("Blockchain");
    expect(CATEGORY_LABELS.web).toBe("Web");
  });
});

// ---------------------------------------------------------------------------
// PAGE_SIZE
// ---------------------------------------------------------------------------

describe("PAGE_SIZE", () => {
  it("is a positive integer", () => {
    expect(PAGE_SIZE).toBeGreaterThan(0);
    expect(Number.isInteger(PAGE_SIZE)).toBe(true);
  });

  it("is 60", () => {
    expect(PAGE_SIZE).toBe(60);
  });
});

describe("providerUrl", () => {
  it("uses the provider website when present", () => {
    expect(
      providerUrl({
        provider: { name: "Modal", url: "https://modal.com" },
        url: "https://api.modal.com",
      }),
    ).toBe("https://modal.com");
  });

  it("falls back to the upstream URL without provider metadata", () => {
    expect(providerUrl({ url: "https://api.example.com" })).toBe(
      "https://api.example.com",
    );
  });
});

describe("orderServices", () => {
  const makeService = (id: string, name = id): Service => ({
    endpoints: [],
    id,
    methods: {},
    name,
    url: `https://${id}.example.com`,
  });

  it("pins featured services and removes temporary name labels", () => {
    const services = [
      makeService("later"),
      makeService("openai", "OpenAI (New)"),
      makeService("anthropic"),
    ];

    expect(
      orderServices(services).map(({ id, name }) => ({ id, name })),
    ).toEqual([
      { id: "openai", name: "OpenAI" },
      { id: "anthropic", name: "anthropic" },
      { id: "later", name: "later" },
    ]);
    expect(services[1].name).toBe("OpenAI (New)");
  });
});

describe("buildTryCommands", () => {
  const service: Service = {
    endpoints: [],
    id: "test",
    methods: {},
    name: "Test",
    serviceUrl: "https://test.mpp.dev",
    url: "https://test.dev",
  };

  it("includes a JSON request for non-GET endpoints", () => {
    const commands = buildTryCommands(service, {
      method: "POST",
      path: "/responses",
    });

    expect(commands).toContain(
      `'https://test.mpp.dev/responses' \\\n    -X POST --json '{"input":"Hello!"}'`,
    );
    expect(commands).toContain("curl -fsSL https://tempo.xyz/install | bash");
    expect(commands).toContain("tempo wallet login");
    expect(commands).toContain("tempo request");
  });

  it("omits a request body for GET endpoints", () => {
    const commands = buildTryCommands(service, {
      method: "GET",
      path: "/search",
    });

    expect(commands).toContain(
      "tempo request \\\n    'https://test.mpp.dev/search'",
    );
    expect(commands).not.toContain("--json");
    expect(commands).not.toContain("-X GET");
  });

  it("passes the URL to the shell as one literal argument", () => {
    const path = "/a;b$(c)&d='e'";
    const commands = buildTryCommands(service, { method: "GET", path });
    const argument = commands.slice(commands.indexOf("tempo request"));
    const output = execFileSync("bash", [
      "-c",
      argument.replace("tempo request", "printf '%s\\n'"),
    ]);

    expect(output.toString()).toBe(`${new URL(path, service.serviceUrl)}\n`);
  });
});

// ---------------------------------------------------------------------------
// serviceBadges / filterByBadges
// ---------------------------------------------------------------------------

describe("serviceBadges", () => {
  const OUSD = "0x20c0000000000000000000006a37DA5C996874BE";
  const PATH_USD = "0x20c0000000000000000000000000000000000000";
  const withMethods = (methods: Service["methods"]) => ({ methods });

  it("badges OUSD case-insensitively", () => {
    expect(
      serviceBadges(
        withMethods({
          tempo: { assets: [OUSD.toLowerCase()], intents: ["charge"] },
        }),
      ),
    ).toEqual(["ousd"]);
  });

  it("badges sessions from the Tempo intents", () => {
    expect(
      serviceBadges(
        withMethods({
          tempo: { assets: [OUSD, PATH_USD], intents: ["charge", "session"] },
        }),
      ),
    ).toEqual(["ousd", "sessions"]);
  });

  it("ignores other assets and methods", () => {
    expect(
      serviceBadges(
        withMethods({
          stripe: { assets: [OUSD], intents: ["session"] },
          tempo: { assets: [PATH_USD], intents: ["charge"] },
        }),
      ),
    ).toEqual([]);
    expect(serviceBadges(withMethods({}))).toEqual([]);
  });

  it("ignores malformed Tempo method data", () => {
    const malformed = (tempo: unknown) =>
      ({ methods: { tempo } }) as unknown as Pick<Service, "methods">;
    expect(serviceBadges(malformed(null))).toEqual([]);
    expect(serviceBadges(malformed("tempo"))).toEqual([]);
    expect(
      serviceBadges(malformed({ assets: OUSD, intents: "session" })),
    ).toEqual([]);
    expect(
      serviceBadges(malformed({ assets: [42, null, OUSD], intents: [1] })),
    ).toEqual(["ousd"]);
    expect(
      serviceBadges({ methods: undefined } as unknown as Pick<
        Service,
        "methods"
      >),
    ).toEqual([]);
  });

  it("keeps services carrying every selected badge", () => {
    const ousdSession = {
      id: "a",
      ...withMethods({ tempo: { assets: [OUSD], intents: ["session"] } }),
    };
    const ousdCharge = {
      id: "b",
      ...withMethods({ tempo: { assets: [OUSD], intents: ["charge"] } }),
    };
    const pathSession = {
      id: "c",
      ...withMethods({ tempo: { assets: [PATH_USD], intents: ["session"] } }),
    };
    const all = [ousdSession, ousdCharge, pathSession];
    expect(filterByBadges(all, []).map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(filterByBadges(all, ["ousd"]).map((s) => s.id)).toEqual(["a", "b"]);
    expect(filterByBadges(all, ["sessions"]).map((s) => s.id)).toEqual([
      "a",
      "c",
    ]);
    expect(filterByBadges(all, ["ousd", "sessions"]).map((s) => s.id)).toEqual([
      "a",
    ]);
  });
});
