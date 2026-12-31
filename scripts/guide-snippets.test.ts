import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  baselineGuides,
  guideBlocks,
  guideSnippetsDir,
  programFiles,
} from "./guide-snippets.ts";

// Each guide that starts from the baseline shows its changes with
// `// [!diff]` blocks generated from its finished programs in
// src/snippets/guides/<guide>/, which CI type-checks and `pnpm check:guides`
// runs against Tempo testnet. These tests keep code out of the pages.
describe("guide snippets", () => {
  const guides = baselineGuides();

  it("has a program directory only for baseline guides", () => {
    const dirs = existsSync(guideSnippetsDir)
      ? readdirSync(guideSnippetsDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
      : [];
    expect(dirs.filter((dir) => !guides.includes(dir))).toEqual([]);
  });

  for (const guide of guides) {
    const blocks = guideBlocks(guide);

    for (const block of blocks)
      it(`${guide}.mdx:${block.line} generates its code from the ${block.file} program`, () => {
        const marker = new RegExp(
          `^// \\[!diff ~/snippets/baseline/${block.file} ~/snippets/guides/${guide}/${block.file}(:[\\w-]+)?\\]$`,
        );
        expect(
          block.body.length === 1 && marker.test(block.body[0]),
          `write the change in src/snippets/guides/${guide}/${block.file} and show it with // [!diff ~/snippets/baseline/${block.file} ~/snippets/guides/${guide}/${block.file}]`,
        ).toBe(true);
      });

    for (const file of programFiles) {
      const own = existsSync(join(guideSnippetsDir, guide, file));
      const shown = blocks.some((block) => block.file === file);
      it(`${guide}: ${file} ${shown ? "has a finished copy" : "is the baseline"}`, () => {
        expect(
          own,
          shown
            ? `add src/snippets/guides/${guide}/${file}: the baseline with the page's changes applied`
            : `remove src/snippets/guides/${guide}/${file}: the page doesn't change it`,
        ).toBe(shown);
      });
    }
  }
});
