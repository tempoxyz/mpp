import { describe, expect, it } from "vitest";
import config from "../../vocs.config.js";
import { activeSection, docsSections } from "./docs-sections.js";

const paths = [
  "/overview",
  "/quickstart/server",
  "/guides/building-with-an-llm",
  "/guides",
  "/guides/one-time-payments",
  "/guides/private-payments",
  "/advanced/security",
  "/protocol",
  "/intents/charge",
  "/extensions/discovery",
  "/payment-methods/tempo",
  "/sdk/typescript",
  "/blog",
];

describe("docs sections", () => {
  it("match the Vocs top nav", () => {
    const topNav = (config.topNav ?? []) as {
      link?: string;
      match?: (path: string) => boolean;
      text: string;
    }[];
    for (const section of docsSections) {
      expect(topNav.find((item) => item.text === section.text)?.link).toBe(
        section.link,
      );
    }
    for (const path of paths) {
      const fromNav = topNav.find(
        (item) =>
          docsSections.some((section) => section.text === item.text) &&
          item.match?.(path),
      );
      expect(activeSection(path)?.text, path).toBe(fromNav?.text);
    }
  });
});
