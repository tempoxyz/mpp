import { createHash } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { seedAssets, verifyAsset } from "./seed-r2-assets.js";

const body = new TextEncoder().encode("asset");
const asset = {
  pathname: "logos/test.svg",
  url: "https://wgfdjv2jfqz2dlpx.public.blob.vercel-storage.com/logos/test.svg",
  size: body.length,
  sha256: createHash("sha256").update(body).digest("hex"),
  contentType: "image/svg+xml",
};
function credentials() {
  vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "ba6ee3674b03f08481e57ff9992c601e");
  vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-token");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("checks source bytes", () => {
  verifyAsset(asset, body);
  expect(() => verifyAsset(asset, new Uint8Array())).toThrow("checksum");
});
it("uploads and reads back missing objects", async () => {
  credentials();
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(body))
    .mockResolvedValueOnce(new Response(null))
    .mockResolvedValueOnce(new Response(body));
  vi.stubGlobal("fetch", request);
  await seedAssets([asset]);
  expect(request).toHaveBeenCalledTimes(4);
  expect(request.mock.calls[2]?.[1]).toMatchObject({
    method: "PUT",
    headers: { "Content-Type": "image/svg+xml" },
  });
});
it("does not overwrite mismatched existing objects", async () => {
  credentials();
  const request = vi.fn(async () => new Response("different"));
  vi.stubGlobal("fetch", request);
  await expect(seedAssets([asset])).rejects.toThrow("checksum");
  expect(request).toHaveBeenCalledOnce();
});
it("rejects paths and sources outside the fixed asset collection", async () => {
  credentials();
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  await expect(
    seedAssets([{ ...asset, pathname: "other/file" }]),
  ).rejects.toThrow("Invalid");
  await expect(
    seedAssets([{ ...asset, url: "https://example.com/logos/test.svg" }]),
  ).rejects.toThrow("Invalid");
  expect(request).not.toHaveBeenCalled();
});
