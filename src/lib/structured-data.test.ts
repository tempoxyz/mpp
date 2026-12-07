import { describe, expect, it } from "vitest";
import {
  blogPosting,
  breadcrumbData,
  breadcrumbTrail,
} from "./structured-data.js";

const sidebar = {
  "/": [
    {
      items: [
        { link: "/overview", text: "Overview" },
        {
          items: [{ link: "/quickstart/agent", text: "Use with agents" }],
          link: "/quickstart",
          text: "Quickstart",
        },
      ],
      text: "Get started",
    },
  ],
  "/sdk": [
    { link: "/sdk", text: "Overview" },
    {
      items: [
        { link: "/sdk/typescript", text: "Getting started" },
        {
          items: [
            {
              items: [
                { link: "/sdk/typescript/client/Mppx.create", text: ".create" },
              ],
              text: "Mppx",
            },
          ],
          text: "Client reference",
        },
      ],
      text: "TypeScript",
    },
  ],
};

describe("breadcrumbTrail", () => {
  it("follows linked sidebar parents and skips unlinked groups", () => {
    expect(breadcrumbTrail(sidebar, "/quickstart/agent")).toEqual([
      { name: "Home", path: "/" },
      { name: "Quickstart", path: "/quickstart" },
      { name: "Use with agents", path: "/quickstart/agent" },
    ]);
  });

  it("names SDK pages in full under their unlinked language group", () => {
    expect(
      breadcrumbTrail(sidebar, "/sdk/typescript/client/Mppx.create"),
    ).toEqual([
      { name: "Home", path: "/" },
      { name: "SDKs", path: "/sdk" },
      { name: "TypeScript", path: "/sdk/typescript" },
      { name: "Mppx.create", path: "/sdk/typescript/client/Mppx.create" },
    ]);
  });

  it("returns nothing for the home page and pages outside the sidebar", () => {
    expect(breadcrumbTrail(sidebar, "/")).toBeUndefined();
    expect(breadcrumbTrail(sidebar, "/blog")).toBeUndefined();
  });
});

describe("blogPosting", () => {
  it("describes a post with its publish date and MPP as publisher", () => {
    const post = blogPosting(
      "/blog/payment-hooks",
      {
        description: "Typed payment hooks.",
        publishedAt: "2026-05-21",
        title: "Payment hooks",
      },
      "https://mpp.dev",
    );
    expect(post).toMatchObject({
      "@type": "BlogPosting",
      datePublished: "2026-05-21",
      description: "Typed payment hooks.",
      headline: "Payment hooks",
      publisher: { "@type": "Organization", name: "MPP" },
      url: "https://mpp.dev/blog/payment-hooks",
    });
  });

  it("skips pages without a publish date", () => {
    expect(
      blogPosting("/blog", { title: "Blog" }, "https://mpp.dev"),
    ).toBeUndefined();
  });
});

describe("breadcrumbData", () => {
  it("emits a BreadcrumbList with absolute URLs for docs pages", () => {
    expect(breadcrumbData(sidebar, "/quickstart", "https://mpp.dev")).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          item: "https://mpp.dev/",
          name: "Home",
          position: 1,
        },
        {
          "@type": "ListItem",
          item: "https://mpp.dev/quickstart",
          name: "Quickstart",
          position: 2,
        },
      ],
    });
  });

  it("falls back to mpp.dev when the build has no base URL", () => {
    expect(
      breadcrumbData(sidebar, "/quickstart", "")?.itemListElement[0]?.item,
    ).toBe("https://mpp.dev/");
    expect(
      blogPosting(
        "/blog/payment-hooks",
        { publishedAt: "2026-05-21", title: "Payment hooks" },
        "",
      )?.url,
    ).toBe("https://mpp.dev/blog/payment-hooks");
  });

  it("skips blog pages", () => {
    expect(
      breadcrumbData(sidebar, "/blog/payment-hooks", "https://mpp.dev"),
    ).toBeUndefined();
  });
});
