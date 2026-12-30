import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import packageJson from "../package.json";
import uncheckedTypeScriptBlocks from "./unchecked-typescript-blocks.json";

const PAGES_DIR = join(import.meta.dirname, "../src/pages");
const TYPESCRIPT_SDK_DIR = join(PAGES_DIR, "sdk/typescript");
const PACKAGE_MANAGER_LABELS = new Map([
  ["bun", /^\$ (?:bun|bunx)\b/m],
  ["npm", /^\$ (?:npm|npx)\b/m],
  ["pnpm", /^\$ pnpm\b/m],
]);

function findMdxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return findMdxFiles(path);
    return entry.name.endsWith(".mdx") ? [path] : [];
  });
}

function checkBashFences(
  content: string,
): Array<{ label: string; line: number }> {
  const lines = content.split("\n");
  const violations: Array<{ label: string; line: number }> = [];
  const codeGroups: Array<{ end: number; labels: string[]; start: number }> =
    [];

  for (const [index, line] of lines.entries()) {
    const opening = line.match(/^(:{3,4})code-group$/);
    if (!opening) continue;

    const end = lines.indexOf(opening[1], index + 1);
    if (end === -1) continue;
    const labels = lines.slice(index + 1, end).flatMap((groupLine) => {
      const match = groupLine.match(/^```bash \[([^\]]+)\]$/);
      return match ? [match[1]] : [];
    });
    codeGroups.push({ end, labels, start: index });
  }

  for (const [index, line] of lines.entries()) {
    const match = line.match(/^```bash(?: \[([^\]]+)\])?$/);
    if (!match) continue;

    const label = match[1] ?? "";
    if (label === "test.sh") continue;

    const codeGroup = codeGroups.find(
      ({ end, start }) => index > start && index < end,
    );
    const isDistinctTabLabel =
      codeGroup !== undefined &&
      !PACKAGE_MANAGER_LABELS.has(label) &&
      label.toLowerCase() !== "terminal" &&
      !label.endsWith(".sh") &&
      codeGroup.labels.length > 1 &&
      new Set(codeGroup.labels).size === codeGroup.labels.length;
    if (isDistinctTabLabel) continue;

    const commandPattern = PACKAGE_MANAGER_LABELS.get(label);
    if (commandPattern) {
      const closingFence = lines.indexOf("```", index + 1);
      const block = lines.slice(index + 1, closingFence).join("\n");
      if (commandPattern.test(block)) continue;
    }

    violations.push({ label: label || "unlabeled", line: index + 1 });
  }

  return violations;
}

function packageName(specifier: string): string {
  if (!specifier.startsWith("@")) return specifier.split("/")[0];
  return specifier.split("/").slice(0, 2).join("/");
}

function checkUsageTwoslash(content: string): number[] {
  const installedPackages = new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
  ]);
  const lines = content.split("\n");
  const violations: number[] = [];
  let inUsage = false;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.startsWith("## ")) inUsage = line === "## Usage";
    if (!inUsage || !/^```ts(?: |$)/.test(line)) continue;

    if (/^```ts twoslash(?: |$)/.test(line)) break;

    const closingFence = lines.indexOf("```", index + 1);
    const block = lines.slice(index + 1, closingFence).join("\n");
    const imports = [...block.matchAll(/from ['"]([^'"]+)['"]/g)].map(
      ([, specifier]) => specifier,
    );
    const canTypecheck =
      imports.length > 0 &&
      imports.every(
        (specifier) =>
          specifier.startsWith(".") ||
          specifier.startsWith("node:") ||
          installedPackages.has(packageName(specifier)),
      );
    if (canTypecheck) violations.push(index + 1);
    break;
  }

  return violations;
}

const UNCHECKED_TYPESCRIPT_BLOCKS: Record<string, number> =
  uncheckedTypeScriptBlocks;

function findUncheckedTypeScriptBlocks(content: string): number[] {
  const lines = content.split("\n");
  const unchecked: number[] = [];

  for (let index = 0; index < lines.length; index++) {
    const opening = lines[index].match(/^\s*(`{3,})(\S*)(.*)$/);
    if (!opening) continue;

    const [, fence, lang, meta] = opening;
    if (
      /^(?:ts|tsx|typescript)$/.test(lang) &&
      !/(?:^|\s)twoslash(?:\s|$)/.test(meta)
    )
      unchecked.push(index + 1);

    const closing = lines.findIndex(
      (line, lineIndex) => lineIndex > index && line.trim() === fence,
    );
    if (closing !== -1) index = closing;
  }

  return unchecked;
}

describe("documentation code fences", () => {
  it("detects invalid bash labels", () => {
    expect(checkBashFences("```bash [terminal]\n$ mppx --help\n```")).toEqual([
      { label: "terminal", line: 1 },
    ]);
    expect(checkBashFences("```bash [test.sh]\n$ mppx --help\n```")).toEqual(
      [],
    );
    expect(checkBashFences("```bash [npm]\n$ npm install mppx\n```")).toEqual(
      [],
    );
    expect(
      checkBashFences(
        "::::code-group\n```bash [Claude]\n$ claude mcp add mpp\n```\n```bash [Codex]\n$ codex mcp add mpp\n```\n::::",
      ),
    ).toEqual([]);
    expect(
      checkBashFences(
        "::::code-group\n```bash [Client]\n$ first\n```\n```bash [Client]\n$ second\n```\n::::",
      ),
    ).toEqual([
      { label: "Client", line: 2 },
      { label: "Client", line: 5 },
    ]);
    expect(
      checkBashFences(
        ":::code-group\n```bash [npm]\n$ pnpm add mppx\n```\n```bash [pnpm]\n$ pnpm add mppx\n```\n:::",
      ),
    ).toEqual([{ label: "npm", line: 2 }]);
  });

  it("detects typecheckable Usage examples without twoslash", () => {
    expect(
      checkUsageTwoslash(
        "## Usage\n\n```ts [example.ts]\nimport { Hono } from 'hono'\n```",
      ),
    ).toEqual([3]);
    expect(
      checkUsageTwoslash(
        "## Usage\n\n```ts twoslash [example.ts]\nimport { Hono } from 'hono'\n```",
      ),
    ).toEqual([]);
  });

  it("finds TypeScript blocks without twoslash", () => {
    expect(
      findUncheckedTypeScriptBlocks(
        "```ts [a.ts]\nconst a = 1\n```\n\n```ts twoslash [b.ts]\nconst b = 1\n```\n\n````mdx\n```ts\nconst c = 1\n```\n````\n\n```tsx\nconst d = 1\n```",
      ),
    ).toEqual([1, 15]);
  });

  it("lists only existing pages in unchecked-typescript-blocks.json", () => {
    const pages = new Set(
      findMdxFiles(PAGES_DIR).map((file) => file.slice(PAGES_DIR.length + 1)),
    );
    expect(
      Object.keys(UNCHECKED_TYPESCRIPT_BLOCKS).filter(
        (page) => !pages.has(page),
      ),
    ).toEqual([]);
  });

  for (const file of findMdxFiles(PAGES_DIR)) {
    const relative = file.slice(PAGES_DIR.length + 1);
    const unchecked = findUncheckedTypeScriptBlocks(readFileSync(file, "utf8"));
    const allowed = UNCHECKED_TYPESCRIPT_BLOCKS[relative] ?? 0;

    // Every TypeScript example type-checks with twoslash. Pages listed in
    // scripts/unchecked-typescript-blocks.json may keep that many plain blocks
    // until they are converted; the count can only go down.
    it(`${relative} type-checks its TypeScript examples`, () => {
      expect(
        unchecked.length,
        unchecked.length > allowed
          ? `add twoslash to the block at line ${unchecked.join(", ")}: hide setup above // ---cut--- so the example type-checks`
          : `${relative} now has ${unchecked.length} plain TypeScript block(s): lower its entry in scripts/unchecked-typescript-blocks.json`,
      ).toBe(allowed);
    });
  }

  for (const file of findMdxFiles(PAGES_DIR)) {
    const relative = file.slice(PAGES_DIR.length + 1);
    const violations = checkBashFences(readFileSync(file, "utf8"));

    it(`${relative} uses standard bash fence labels`, () => {
      expect(
        violations,
        violations
          .map(({ label, line }) => `line ${line}: [${label}]`)
          .join("\n"),
      ).toHaveLength(0);
    });
  }

  for (const file of findMdxFiles(TYPESCRIPT_SDK_DIR)) {
    const relative = file.slice(TYPESCRIPT_SDK_DIR.length + 1);
    const violations = checkUsageTwoslash(readFileSync(file, "utf8"));

    it(`${relative} typechecks self-contained Usage examples`, () => {
      expect(
        violations,
        violations.map((line) => `line ${line}: add twoslash`).join("\n"),
      ).toHaveLength(0);
    });
  }
});
