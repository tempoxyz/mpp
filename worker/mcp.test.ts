import { describe, expect, it, vi } from "vitest";
import { handleMcp, markdownPath } from "./mcp.js";

const files: Record<string, string> = {
  "/llms.txt": [
    "# MPP",
    "",
    "- [Add payments to your API](/quickstart/server.md): Charge for your API.",
    "- [Machine Payments Protocol](/index.md): The open standard.",
  ].join("\n"),
  "/llms-full.txt": [
    "# MPP",
    "<!-- Source: /quickstart/server -->",
    "",
    "> **Can't find what you're looking for?** Use `search_docs` on the docs MCP server at `/api/mcp` to find what you need.",
    "",
    "# Add payments to your API \\[Charge for access]",
    "Run npx mppx inspect on each paid route.",
    "<!-- Source: /guides/one-time-payments -->",
    "# Charge for each request",
    "Each request settles a payment.",
  ].join("\n"),
  "/assets/md/quickstart/server.md": "# Add payments to your API",
  "/assets/md/index.md": "# Home",
};
const assets = {
  async fetch(request: Request) {
    const value = files[new URL(request.url).pathname];
    return new Response(value ?? "missing", {
      status: value === undefined ? 404 : 200,
    });
  },
};

function rpc(body: unknown, init: RequestInit = {}) {
  return handleMcp(
    new Request("https://mpp.dev/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(body),
      ...init,
    }),
    assets,
  );
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const response = await rpc({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: args },
  });
  return (await response.json()) as {
    result?: { content: { text: string }[]; isError?: boolean };
    error?: { code: number };
  };
}

describe("docs MCP server", () => {
  it("initializes without a session", async () => {
    const response = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("Mcp-Session-Id")).toBeNull();
    const { result } = (await response.json()) as {
      result: { protocolVersion: string; capabilities: object };
    };
    expect(result.protocolVersion).toBe("2025-03-26");
    expect(result.capabilities).toEqual({ tools: {} });
  });

  it("accepts notifications with 202", async () => {
    const response = await rpc({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(response.status).toBe(202);
  });

  it("lists tools", async () => {
    const response = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const { result } = (await response.json()) as {
      result: { tools: { name: string }[] };
    };
    expect(result.tools.map((tool) => tool.name)).toEqual([
      "list_pages",
      "read_page",
      "search_docs",
    ]);
  });

  it("lists pages from llms.txt", async () => {
    const { result } = await call("list_pages");
    expect(JSON.parse(result?.content[0].text ?? "")).toEqual([
      {
        path: "/quickstart/server",
        title: "Add payments to your API",
        description: "Charge for your API.",
      },
      {
        path: "/",
        title: "Machine Payments Protocol",
        description: "The open standard.",
      },
    ]);
  });

  it("reads a page's Markdown export", async () => {
    for (const pagePath of [
      "/quickstart/server",
      "quickstart/server/",
      "/quickstart/server.md",
      "https://mpp.dev/quickstart/server",
    ]) {
      const { result } = await call("read_page", { pagePath });
      expect(result?.content[0].text).toBe("# Add payments to your API");
    }
    expect(
      (await call("read_page", { pagePath: "/" })).result?.content[0].text,
    ).toBe("# Home");
  });

  it("rejects missing pages and path traversal", async () => {
    for (const pagePath of ["/nope", "/../llms.txt", "/assets/../llms"]) {
      const { result } = await call("read_page", { pagePath });
      expect(result?.isError).toBe(true);
    }
    expect(markdownPath("/a/../b")).toBeUndefined();
    expect(markdownPath("https://mpp.dev.example.com/x")).toBeUndefined();
  });

  it("handles long delimiter runs in linear time", () => {
    const start = performance.now();
    expect(markdownPath(`/${"/".repeat(250)}a${"/".repeat(40)}`)).toBe(
      "/assets/md/a.md",
    );
    expect(markdownPath(`/a${"/".repeat(20_000)}b`)).toBeUndefined();
    expect(markdownPath(`/${"a.".repeat(140)}!`)).toBeUndefined();
    expect(performance.now() - start).toBeLessThan(50);
  });

  it("answers small batches and rejects large ones", async () => {
    const response = await rpc([
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "ping" },
    ]);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      { jsonrpc: "2.0", id: 1, result: {} },
      { jsonrpc: "2.0", id: 2, result: {} },
    ]);
    for (const batch of [
      [],
      Array.from({ length: 11 }, (_, id) => ({
        jsonrpc: "2.0",
        id,
        method: "ping",
      })),
    ]) {
      const rejected = await rpc(batch);
      expect(rejected.status).toBe(400);
      expect(
        ((await rejected.json()) as { error: { code: number } }).error.code,
      ).toBe(-32600);
    }
  });

  it("searches the documentation", async () => {
    const { result } = await call("search_docs", { query: "mppx inspect" });
    expect(JSON.parse(result?.content[0].text ?? "")).toEqual([
      {
        path: "/quickstart/server",
        title: "Add payments to your API",
        snippet: "Run npx mppx inspect on each paid route.",
      },
    ]);
    const repeated = await call("search_docs", {
      query: `${"inspect ".repeat(20)}mppx`,
    });
    expect(JSON.parse(repeated.result?.content[0].text ?? "")).toHaveLength(1);
    const prelude = await call("search_docs", { query: "looking for" });
    expect(JSON.parse(prelude.result?.content[0].text ?? "")).toEqual([]);
  });

  it("returns JSON-RPC errors for bad input", async () => {
    expect((await call("read_page", {})).error?.code).toBe(-32602);
    expect((await call("nope")).error?.code).toBe(-32602);
    const response = await rpc({ jsonrpc: "2.0", id: 3, method: "nope" });
    expect(
      ((await response.json()) as { error: { code: number } }).error.code,
    ).toBe(-32601);
    const parse = await rpc(undefined, { body: "{" });
    expect(parse.status).toBe(400);
  });

  it("shares one index load across concurrent cold searches", async () => {
    vi.resetModules();
    const fresh = await import("./mcp.js");
    let loads = 0;
    const counting = {
      fetch(request: Request) {
        if (new URL(request.url).pathname === "/llms-full.txt") loads++;
        return assets.fetch(request);
      },
    };
    const search = () =>
      fresh.handleMcp(
        new Request("https://mpp.dev/api/mcp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name: "search_docs", arguments: { query: "payment" } },
          }),
        }),
        counting,
      );
    const responses = await Promise.all([search(), search(), search()]);
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(loads).toBe(1);
  });

  it("stops waiting on a stalled shared index load", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    try {
      vi.resetModules();
      const fresh = await import("./mcp.js");
      let loads = 0;
      const stalling = {
        fetch(request: Request) {
          if (
            new URL(request.url).pathname === "/llms-full.txt" &&
            loads++ === 0
          )
            return new Promise<Response>(() => {});
          return assets.fetch(request);
        },
      };
      const search = () =>
        fresh.handleMcp(
          new Request("https://mpp.dev/api/mcp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "tools/call",
              params: { name: "search_docs", arguments: { query: "payment" } },
            }),
          }),
          stalling,
        );
      const errorCode = async (response: Promise<Response>) =>
        ((await (await response).json()) as { error?: { code: number } }).error
          ?.code;
      const owner = search();
      await vi.advanceTimersByTimeAsync(0);
      const waiting = search();
      await vi.advanceTimersByTimeAsync(10_001);
      // Both the request that started the stalled load and the one waiting on
      // it fail after the deadline instead of hanging.
      expect(await errorCode(owner)).toBe(-32603);
      expect(await errorCode(waiting)).toBe(-32603);
      const next = await search();
      expect(next.status).toBe(200);
      expect(await errorCode(Promise.resolve(next))).toBeUndefined();
      expect(loads).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects oversized bodies and other methods", async () => {
    const big = await rpc({ padding: "x".repeat(40 * 1024) });
    expect(big.status).toBe(413);
    const get = await handleMcp(new Request("https://mpp.dev/api/mcp"), assets);
    expect(get.status).toBe(405);
  });
});
