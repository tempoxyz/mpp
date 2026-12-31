import { describe, expect, it } from "vitest";
import { serveAsset } from "./assets.js";

function assets(files: Record<string, string>) {
  return {
    async fetch(request: Request) {
      const value = files[new URL(request.url).pathname];
      return new Response(value ?? "missing", {
        status: value === undefined ? 404 : 200,
        headers: { "Cache-Control": "public, max-age=31536000, immutable" },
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
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=0, must-revalidate",
    );
  });
  it("revalidates explicit and direct Markdown URLs", async () => {
    for (const path of ["/overview.md", "/assets/md/overview.md"]) {
      const response = await serveAsset(
        new Request(`https://mpp.dev${path}`),
        store,
      );
      expect(await response.text()).toBe("markdown");
      expect(response.headers.get("Cache-Control")).toBe(
        "public, max-age=0, must-revalidate",
      );
    }
  });
  it("honors Accept quality values", async () => {
    const response = await serveAsset(
      new Request("https://mpp.dev/overview", {
        headers: { Accept: "text/markdown;q=0.3, text/html;q=0.9" },
      }),
      store,
    );
    expect(await response.text()).toBe("html");
  });
  it("serves HTML to terminal clients that ask for it", async () => {
    const response = await serveAsset(
      new Request("https://mpp.dev/overview", {
        headers: { "User-Agent": "curl/8.7.1", Accept: "text/html" },
      }),
      store,
    );
    expect(await response.text()).toBe("html");
  });
  it("serves llms.txt to agents on the home page", async () => {
    for (const headers of [
      { Accept: "text/markdown" },
      { "User-Agent": "curl/8.7.1" },
      { "User-Agent": "Mozilla/5.0 (compatible; ClaudeBot/1.0)" },
    ]) {
      const response = await serveAsset(
        new Request("https://mpp.dev/", { headers }),
        store,
      );
      expect(await response.text()).toBe("index");
    }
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
