import { describe, expect, it } from "vitest";
import { GET, HEAD } from "./pages/_api/[wellKnown]/api-catalog";

describe("/.well-known/api-catalog", () => {
  it("serves the API catalog", async () => {
    const response = await GET(
      new Request("https://mpp.dev/.well-known/api-catalog"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain(
      "application/linkset+json",
    );
    expect((await response.json()).linkset).toBeInstanceOf(Array);
  });

  it("answers HEAD", async () => {
    const response = await HEAD(
      new Request("https://mpp.dev/.well-known/api-catalog", {
        method: "HEAD",
      }),
    );
    expect(response.status).toBe(200);
  });

  it("returns 404 for any other segment", async () => {
    const response = await GET(new Request("https://mpp.dev/foo/api-catalog"));
    expect(response.status).toBe(404);
  });
});
