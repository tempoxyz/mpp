/**
 * Docs sections for the header tabs. Keep in sync with `topNav` in
 * vocs.config.ts (docs-sections.test.ts checks it): Vocs sends those match
 * functions to the browser as source, so they cannot import this module.
 */
export type DocsSection = {
  link: string;
  /** Paths that belong to this section (each matches itself and its children). */
  prefixes: string[];
  /** Paths under `prefixes` that belong to another section. */
  exclude?: string[];
  text: string;
};

export const docsSections: DocsSection[] = [
  {
    link: "/overview",
    prefixes: [
      "/overview",
      "/quickstart",
      "/faq",
      "/use-cases",
      "/mpp-vs-x402",
      "/governance",
      "/guides/building-with-an-llm",
    ],
    text: "Get started",
  },
  {
    exclude: ["/guides/building-with-an-llm", "/guides/private-payments"],
    link: "/guides",
    prefixes: ["/guides", "/partner-integrations", "/tools", "/advanced"],
    text: "Guides",
  },
  {
    link: "/protocol",
    prefixes: ["/protocol", "/intents", "/extensions"],
    text: "Concepts",
  },
  {
    link: "/payment-methods",
    prefixes: ["/payment-methods", "/guides/private-payments"],
    text: "Payment methods",
  },
  { link: "/sdk", prefixes: ["/sdk"], text: "Reference" },
];

function under(path: string, prefix: string) {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function matchesSection(section: DocsSection, path: string | undefined) {
  if (!path) return false;
  if (section.exclude?.some((prefix) => under(path, prefix))) return false;
  return section.prefixes.some((prefix) => under(path, prefix));
}

export function activeSection(path: string | undefined) {
  return docsSections.find((section) => matchesSection(section, path));
}
