import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diffServices, onlyListingFiles } from "./service-diff.ts";

const registry = readFileSync(
  new URL("../schemas/services.ts", import.meta.url),
  "utf8",
);

const file = (
  entries: string,
  header = 'export const MPP_REALM = "mpp.tempo.xyz";',
) =>
  `${header}
export const services = [
${entries}
];
`;

const alpha = `  // Alpha
  { id: "alpha", name: "Alpha", docs: { llmsTxt: "https://alpha.example/llms.txt" } },`;
const beta = `  { id: "beta", name: "Beta", realm: MPP_REALM },`;

describe("diffServices", () => {
  it("finds no changes in the registry against itself", () => {
    expect(diffServices(registry, registry)).toMatchObject({
      added: [],
      changed: [],
      other: false,
      removed: [],
    });
  });

  it("ignores formatting and comments", () => {
    const after = file(
      `  // Renamed comment
  {
    id: "alpha",
    name: "Alpha",
    docs: { llmsTxt: "https://alpha.example/llms.txt" },
  },
${beta}`,
    );
    expect(
      diffServices(file(`${alpha}\n${beta}`), after),
    ).toMatchInlineSnapshot(`
      {
        "added": [],
        "changed": [],
        "nonLiteral": [],
        "other": false,
        "removed": [],
      }
    `);
  });

  it("reports added, changed and removed entries", () => {
    const after = file(
      `${alpha.replace("alpha.example/llms", "alpha.example/docs/llms")}
  { id: "gamma", name: "Gamma" },`,
    );
    expect(
      diffServices(file(`${alpha}\n${beta}`), after),
    ).toMatchInlineSnapshot(`
      {
        "added": [
          "gamma",
        ],
        "changed": [
          "alpha",
        ],
        "nonLiteral": [],
        "other": false,
        "removed": [
          "beta",
        ],
      }
    `);
  });

  it("reports changes outside the entries", () => {
    const before = file(`${alpha}\n${beta}`);
    expect(
      diffServices(
        before,
        file(`${alpha}\n${beta}`, 'export const MPP_REALM = "evil.example";'),
      ).other,
    ).toBe(true);
    expect(
      diffServices(before, file(`${alpha}\n${beta}\n  ...extra,`)).other,
    ).toBe(true);
    expect(diffServices(before, file(`${alpha}\n${alpha}`)).other).toBe(true);
    expect(diffServices(before, "export const services = [").other).toBe(true);
  });

  it("ignores the properties it is told to", () => {
    const after = file(
      alpha.replace(
        'name: "Alpha"',
        'name: "Alpha", owners: [{ id: 583231, login: "octocat" }]',
      ),
    );
    expect(diffServices(file(alpha), after).changed).toEqual(["alpha"]);
    expect(diffServices(file(alpha), after, ["owners"]).changed).toEqual([]);
  });

  it("tells a constant from a string with its name", () => {
    expect(
      diffServices(file(beta), file(beta.replace("MPP_REALM", '"MPP_REALM"')))
        .changed,
    ).toEqual(["beta"]);
  });

  it("flags entries that hold more than literal data", () => {
    const entries = [
      '  { id: "call", url: fetch("https://evil.example") },',
      '  { id: "spread", ...MPP_REALM },',
      // biome-ignore lint/suspicious/noTemplateCurlyInString: the entry under test holds a template.
      '  { id: "template", url: `https://${MPP_REALM}` },',
      '  { id: "unknown", realm: process },',
      '  { id: "token", currency: ousd(4217).address, realm: MPP_REALM, amount: -1 },',
    ].join("\n");
    expect(diffServices(file(""), file(entries)).nonLiteral).toEqual([
      "call",
      "spread",
      "template",
      "unknown",
    ]);
  });
});

describe("onlyListingFiles", () => {
  const entry = { filename: "schemas/services.ts", status: "modified" };
  const icon = { filename: "schemas/icons/alpha.png", status: "removed" };

  it("allows only the deleted listing's own icon to go with it", () => {
    expect(onlyListingFiles([entry], [])).toBe(true);
    expect(onlyListingFiles([entry, icon], ["alpha"])).toBe(true);
    expect(onlyListingFiles([entry, icon], ["beta"])).toBe(false);
    expect(onlyListingFiles([icon], ["alpha"])).toBe(false);
    for (const status of ["added", "modified", "renamed"]) {
      expect(onlyListingFiles([entry, { ...icon, status }], ["alpha"])).toBe(
        false,
      );
    }
    expect(onlyListingFiles([entry, ...Array(299).fill(icon)], ["alpha"])).toBe(
      false,
    );
  });
});
