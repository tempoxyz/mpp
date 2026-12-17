import { describe, expect, it } from "vitest";
import {
  addSitemapLocations,
  assertSitemapXml,
  lastModifiedDates,
  pruneSitemapXml,
} from "./sitemap";

const entry = (location: string) => `
  <url>
    <loc>${location}</loc>
    <lastmod>2026-08-24</lastmod>
  </url>`;

describe("pruneSitemapXml", () => {
  it("removes duplicate and 404 routes", () => {
    const sitemap = `<urlset>${entry("https://mpp.dev/")}${entry(
      "https://mpp.dev/blog",
    )}${entry("https://mpp.dev/")}${entry(
      "https://mpp.dev/blog/",
    )}${entry("https://mpp.dev/404")}</urlset>`;

    const result = pruneSitemapXml(sitemap);

    expect(result.match(/<loc>https:\/\/mpp\.dev\/<\/loc>/g)).toHaveLength(1);
    expect(result.match(/<loc>https:\/\/mpp\.dev\/blog<\/loc>/g)).toHaveLength(
      1,
    );
    expect(result).not.toContain("https://mpp.dev/blog/");
    expect(result).not.toContain("https://mpp.dev/404");
  });

  it("keeps the first complete entry for each location", () => {
    const sitemap = `<urlset>${entry("https://mpp.dev/overview")}${entry(
      "https://mpp.dev/overview",
    )}</urlset>`;

    expect(pruneSitemapXml(sitemap)).toBe(
      `<urlset>${entry("https://mpp.dev/overview")}</urlset>`,
    );
  });

  it("rejects duplicate and 404 routes before publication", () => {
    expect(() =>
      assertSitemapXml(
        `<urlset>${entry("https://mpp.dev/blog")}${entry(
          "https://mpp.dev/blog/",
        )}</urlset>`,
      ),
    ).toThrow("Duplicate sitemap locations");
    expect(() =>
      assertSitemapXml(`<urlset>${entry("https://mpp.dev/404")}</urlset>`),
    ).toThrow("Sitemap must not contain /404");
  });

  it("accepts the pruned sitemap", () => {
    const sitemap = `<urlset>${entry("https://mpp.dev/")}${entry(
      "https://mpp.dev/blog",
    )}${entry("https://mpp.dev/blog/")}</urlset>`;

    expect(() => assertSitemapXml(pruneSitemapXml(sitemap))).not.toThrow();
  });
});

describe("addSitemapLocations", () => {
  it("adds missing routes on the sitemap's origin and skips listed ones", () => {
    const sitemap = `<urlset>${entry("https://mpp.dev/playground/session")}\n</urlset>`;

    const result = addSitemapLocations(sitemap, [
      "/playground/identity",
      "/playground/session",
    ]);

    expect(
      result.match(/<loc>https:\/\/mpp\.dev\/playground\/session<\/loc>/g),
    ).toHaveLength(1);
    expect(result).toContain(
      "<url>\n    <loc>https://mpp.dev/playground/identity</loc>\n  </url>\n</urlset>",
    );
    expect(() => assertSitemapXml(result)).not.toThrow();
  });

  it("leaves an empty sitemap unchanged", () => {
    expect(addSitemapLocations("<urlset></urlset>", ["/playground"])).toBe(
      "<urlset></urlset>",
    );
  });
});

describe("lastModifiedDates", () => {
  const newer = "a".repeat(40);
  const boundary = "b".repeat(40);
  const log = [
    newer,
    "2026-12-05T10:00:00-08:00",
    "",
    "\nsrc/pages/overview.mdx",
    boundary,
    "2026-12-01T09:00:00Z",
    "",
    "\nsrc/pages/overview.mdx",
    "src/pages/quickstart.mdx",
    "",
  ].join("\0");

  it("keeps each file's most recent commit date", () => {
    expect(lastModifiedDates(log).get("src/pages/overview.mdx")).toBe(
      "2026-12-05",
    );
    expect(lastModifiedDates(log).get("src/pages/quickstart.mdx")).toBe(
      "2026-12-01",
    );
  });

  it("drops dates from a shallow clone's boundary commit", () => {
    const dates = lastModifiedDates(log, new Set([boundary]));
    expect(dates.get("src/pages/overview.mdx")).toBe("2026-12-05");
    expect(dates.get("src/pages/quickstart.mdx")).toBeUndefined();
  });
});
