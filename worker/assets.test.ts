import { describe, expect, it } from "vitest";
import { serveAsset } from "./assets.js";

function assets(files: Record<string, string>) {
  return {
    async fetch(request: Request) {
      const value = files[new URL(request.url).pathname];
      return new Response(value ?? "missing", {
        status: value === undefined ? 404 : 200,
      });
    },
  };
}

describe("Worker static content", () => {
  const store = assets({
    "/overview": "html",
    "/assets/md/overview.md": "markdown",
    "/llms.txt": "index",
    "/404": "not found",
    "/SKILL.md": "skill",
  });
  it("negotiates Markdown", async () => {
    const response = await serveAsset(
      new Request("https://mpp.dev/overview", {
        headers: { Accept: "text/markdown" },
      }),
      store,
    );
    expect(await response.text()).toBe("markdown");
    expect(response.headers.get("Vary")).toContain("Accept");
  });
  it("keeps HTML for link previews", async () => {
    const response = await serveAsset(
      new Request("https://mpp.dev/overview", {
        headers: { "User-Agent": "Slackbot", Accept: "text/markdown" },
      }),
      store,
    );
    expect(await response.text()).toBe("html");
  });
  it("serves published Markdown files before twins", async () => {
    expect(
      await (
        await serveAsset(new Request("https://mpp.dev/SKILL.md"), store)
      ).text(),
    ).toBe("skill");
  });
  it("returns a real 404", async () => {
    const response = await serveAsset(
      new Request("https://mpp.dev/missing"),
      store,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("not found");
  });
});
