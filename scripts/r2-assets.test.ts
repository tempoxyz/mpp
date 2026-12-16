import { afterEach, expect, it, vi } from "vitest";
import { putAsset } from "./r2-assets.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uploads only logo keys to the dedicated bucket", async () => {
  vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account");
  vi.stubEnv("CLOUDFLARE_API_TOKEN", "token");
  const fetcher = vi.fn(async () => new Response(null));
  vi.stubGlobal("fetch", fetcher);
  await putAsset("logos/example.svg", "svg", "image/svg+xml");
  expect(fetcher).toHaveBeenCalledWith(
    "https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/mpp-assets/objects/logos/example.svg",
    expect.objectContaining({ method: "PUT", body: "svg" }),
  );
  await expect(
    putAsset("fonts/private.woff2", "font", "font/woff2"),
  ).rejects.toThrow("Only logo objects");
  expect(fetcher).toHaveBeenCalledOnce();
});
