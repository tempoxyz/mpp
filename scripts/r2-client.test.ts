import { afterEach, expect, it, vi } from "vitest";
import { createAssetClient } from "./r2-client.js";

const account = "ba6ee3674b03f08481e57ff9992c601e";
function credentials() {
  vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", account);
  vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-token");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("derives S3 credentials and signs only the asset-bucket request", async () => {
  credentials();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ result: { id: "1".repeat(32), status: "active" } }),
    )
    .mockResolvedValueOnce(new Response(null));
  vi.stubGlobal("fetch", fetcher);
  const client = await createAssetClient();
  await client.request("logos/test.svg", { method: "PUT", body: "svg" });
  expect(fetcher.mock.calls[0]?.[0]).toBe(
    `https://api.cloudflare.com/client/v4/accounts/${account}/tokens/verify`,
  );
  const request = fetcher.mock.calls[1]?.[0] as Request;
  expect(request.url).toBe(
    `https://${account}.r2.cloudflarestorage.com/mpp-assets/logos/test.svg`,
  );
  expect(request.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 /);
  expect(request.headers.get("authorization")).not.toContain("test-token");
  expect(await request.text()).toBe("svg");
  await expect(client.request("../other-bucket")).rejects.toThrow(
    "Invalid site asset key",
  );
});
it("rejects inactive tokens", async () => {
  credentials();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ result: { id: "1".repeat(32), status: "disabled" } }),
    ),
  );
  await expect(createAssetClient()).rejects.toThrow("not active");
});
