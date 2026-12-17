import { afterEach, expect, it, vi } from "vitest";
import { putAsset } from "./r2-assets.ts";

const request = vi.hoisted(() => vi.fn());
vi.mock("./r2-client.ts", () => ({
  createAssetClient: async () => ({ request }),
}));
afterEach(() => request.mockReset());

it("uploads only logo keys through the S3 client", async () => {
  request.mockResolvedValue(new Response(null));
  await putAsset("logos/example.svg", "svg", "image/svg+xml");
  expect(request).toHaveBeenCalledWith(
    "logos/example.svg",
    expect.objectContaining({ method: "PUT", body: "svg" }),
  );
  await expect(
    putAsset("fonts/private.woff2", "font", "font/woff2"),
  ).rejects.toThrow("Only logo objects");
  expect(request).toHaveBeenCalledOnce();
});
