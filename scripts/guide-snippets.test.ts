import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  baselineGuides,
  baselineProgram,
  containsLine,
  containsRun,
  guideHunks,
  guideProgram,
  guideSnippetsDir,
  programFiles,
} from "./guide-snippets.ts";

// Each guide that starts from the baseline shows its changes as diff blocks.
// The finished programs live in src/snippets/guides/<guide>/, where CI
// type-checks them and `pnpm check:guides` runs them against Tempo testnet.
// These tests keep the diffs on the page in step with those programs.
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
    const hunks = guideHunks(guide);

    for (const file of programFiles) {
      const own = existsSync(join(guideSnippetsDir, guide, file));
      const edited = hunks.some((hunk) => hunk.file === file);
      it(`${guide}: ${file} ${edited ? "has a finished copy" : "is the baseline"}`, () => {
        expect(
          own,
          edited
            ? `add src/snippets/guides/${guide}/${file} with the page's changes applied to the baseline`
            : `remove src/snippets/guides/${guide}/${file}: the page doesn't change it`,
        ).toBe(edited);
      });
    }

    for (const hunk of hunks) {
      it(`${guide}.mdx:${hunk.line} matches the ${hunk.file} programs`, () => {
        for (const line of hunk.removed)
          expect(
            containsLine(baselineProgram(hunk.file), line),
            `removed line is not in src/snippets/baseline/${hunk.file}: ${line.trim()}`,
          ).toBe(true);
        for (const run of hunk.after)
          expect(
            containsRun(guideProgram(guide, hunk.file), run),
            `src/snippets/guides/${guide}/${hunk.file} doesn't contain:\n${run.join("\n")}`,
          ).toBe(true);
      });
    }
  }
});
