import { afterEach, expect, it, vi } from "vitest";
import { GET } from "../src/pages/_api/api/icon.js";

afterEach(() => vi.unstubAllGlobals());

it("probes curated icons through the Worker asset binding", async () => {
  const network = vi.fn(() =>
    Promise.reject(new Error("unexpected network request")),
  );
  vi.stubGlobal("fetch", network);
  const fetchAsset = vi.fn(async (request: Request) => {
    expect(new URL(request.url).pathname).toBe("/icons/worker-test-icon.svg");
    expect(request.method).toBe("HEAD");
    return new Response(null);
  });
  const response = await GET(
    new Request("https://mpp.example/api/icon?id=worker-test-icon"),
    {
      ASSETS: { fetch: fetchAsset },
    },
  );
  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe("/icons/worker-test-icon.svg");
  expect(fetchAsset).toHaveBeenCalledOnce();
  expect(network).not.toHaveBeenCalled();
});
