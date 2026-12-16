import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./playground-proxy.ts";

describe("/playground proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  function stubFetch() {
    const calls: { init?: RequestInit; url: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ init, url: String(input) });
        return new Response("ok", {
          headers: {
            "content-encoding": "gzip",
            "content-type": "text/html",
            "transfer-encoding": "chunked",
          },
        });
      }),
    );
    return calls;
  }

  it("proxies to the deployed Worker by default", async () => {
    vi.stubEnv("PLAYGROUND_WORKER_ORIGIN", "");
    vi.stubEnv("MPP_ENV", "production");
    const calls = stubFetch();

    const response = await proxy(
      new Request("https://mpp.dev/playground/identity/api/haiku?tier=email", {
        body: "{}",
        headers: {
          "accept-encoding": "gzip, deflate, br, zstd",
          "cf-connecting-ip": "203.0.113.7",
          "x-forwarded-for": "198.51.100.8",
          "x-real-ip": "198.51.100.9",
        },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("transfer-encoding")).toBeNull();
    expect(calls[0]?.url).toBe(
      "https://mpp-playground.porto.workers.dev/playground/identity/api/haiku?tier=email",
    );
    expect(new Headers(calls[0]?.init?.headers).get("x-real-ip")).toBe(
      "203.0.113.7",
    );
    expect(
      new Headers(calls[0]?.init?.headers).get("accept-encoding"),
    ).toBeNull();
    expect(
      new Headers(calls[0]?.init?.headers).get("x-forwarded-for"),
    ).toBeNull();
    expect(calls[0]?.init?.body).toBeInstanceOf(ArrayBuffer);
  });

  it("omits client IP forwarding without a Cloudflare address", async () => {
    vi.stubEnv("MPP_ENV", "production");
    const calls = stubFetch();
    await proxy(
      new Request("https://mpp.dev/playground/identity/api/config", {
        headers: {
          "x-real-ip": "198.51.100.9",
          "x-forwarded-for": "198.51.100.8",
        },
      }),
    );
    const headers = new Headers(calls[0]?.init?.headers);
    expect(headers.get("x-real-ip")).toBeNull();
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("serves the page at the unslashed path", async () => {
    vi.stubEnv(
      "PLAYGROUND_WORKER_ORIGIN",
      "https://playground.example.workers.dev/",
    );
    const calls = stubFetch();

    await proxy(new Request("https://mpp.dev/playground/identity"));

    expect(calls[0]?.url).toBe(
      "https://playground.example.workers.dev/playground/identity/",
    );
  });

  it("serves the session page at its unslashed path", async () => {
    vi.stubEnv(
      "PLAYGROUND_WORKER_ORIGIN",
      "https://playground.example.workers.dev/",
    );
    const calls = stubFetch();

    await proxy(new Request("https://mpp.dev/playground/session"));

    expect(calls[0]?.url).toBe(
      "https://playground.example.workers.dev/playground/session/",
    );
  });

  it("is off on preview deployments", async () => {
    vi.stubEnv("MPP_ENV", "preview");
    const calls = stubFetch();

    const response = await proxy(
      new Request("https://preview.example.workers.dev/playground/identity/"),
    );

    expect(response.status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("caches hashed assets for good and never the page", async () => {
    vi.stubEnv("MPP_ENV", "production");
    stubFetch();

    const asset = await proxy(
      new Request("https://mpp.dev/playground/assets/index-abc123.js"),
    );
    expect(asset.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(asset.headers.get("cdn-cache-control")).toBe("max-age=31536000");

    const page = await proxy(
      new Request("https://mpp.dev/playground/identity"),
    );
    expect(page.headers.get("cdn-cache-control")).toBe("no-store");

    const api = await proxy(
      new Request("https://mpp.dev/playground/identity/api/config"),
    );
    expect(api.headers.get("cdn-cache-control")).toBeNull();
  });
});
