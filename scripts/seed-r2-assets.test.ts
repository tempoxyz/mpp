import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { seedAssets, verifyAsset } from "./seed-r2-assets.ts";

const r2request = vi.hoisted(() => vi.fn());
vi.mock("./r2-client.ts", () => ({
  createAssetClient: async () => ({ request: r2request }),
}));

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
  r2request.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("checks source bytes", () => {
  verifyAsset(asset, body);
  expect(() => verifyAsset(asset, new Uint8Array())).toThrow("checksum");
});
it("uploads and reads back missing objects", async () => {
  credentials();
  r2request
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null))
    .mockResolvedValueOnce(new Response(body));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body)),
  );
  await seedAssets([asset]);
  expect(r2request).toHaveBeenCalledTimes(3);
  expect(r2request.mock.calls[1]?.[1]).toMatchObject({
    method: "PUT",
    headers: { "Content-Type": "image/svg+xml" },
  });
});
it("does not overwrite mismatched existing objects", async () => {
  credentials();
  r2request.mockResolvedValue(new Response("different"));
  await expect(seedAssets([asset])).rejects.toThrow("checksum");
  expect(r2request).toHaveBeenCalledOnce();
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

it("loads the workflow entrypoint directly with Node", () => {
  const result = spawnSync(process.execPath, ["scripts/seed-r2-assets.ts"], {
    encoding: "utf8",
    env: {
      ...process.env,
      CLOUDFLARE_ACCOUNT_ID: "",
      CLOUDFLARE_API_TOKEN: "",
    },
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(
    "production asset-bucket credentials are required",
  );
  expect(result.stderr).not.toContain("ERR_MODULE_NOT_FOUND");
});
