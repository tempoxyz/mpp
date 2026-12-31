import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Guides that start from the baseline server and client keep their finished
 * programs in src/snippets/guides/<guide>/. A guide that leaves a file
 * unchanged has no copy of it and runs the baseline file instead. The page
 * shows each change with `// [!diff ~/snippets/baseline/<file>
 * ~/snippets/guides/<guide>/<file>[:region]]` (scripts/remark-snippet-diff.ts),
 * so the program is the only copy of the code.
 */
export const root = resolve(import.meta.dirname, "..");
export const baselineDir = join(root, "src/snippets/baseline");
export const guideSnippetsDir = join(root, "src/snippets/guides");
export const guidesDir = join(root, "src/pages/guides");

export const programFiles = ["server.ts", "client.ts"] as const;
export type ProgramFile = (typeof programFiles)[number];

export type GuideBlock = {
  /** The code block's lines, without the fence. */
  body: string[];
  /** The file the block shows, from the fence title. */
  file: ProgramFile;
  /** 1-based line of the opening fence in the guide page. */
  line: number;
};

/** Guides whose page renders `<BaselineStartsFrom />`. */
export function baselineGuides(): string[] {
  return readdirSync(guidesDir)
    .filter((file) => file.endsWith(".mdx"))
    .filter((file) =>
      readFileSync(join(guidesDir, file), "utf8").includes(
        "<BaselineStartsFrom />",
      ),
    )
    .map((file) => file.replace(/\.mdx$/, ""))
    .sort();
}

/**
 * Code blocks titled server.ts or client.ts in the section that follows
 * `<BaselineStartsFrom />`, where a guide changes the baseline.
 */
export function guideBlocks(guide: string): GuideBlock[] {
  const page = readFileSync(join(guidesDir, `${guide}.mdx`), "utf8").split(
    "\n",
  );
  const startsFrom = page.indexOf("<BaselineStartsFrom />");
  const sectionStart = page.findIndex(
    (line, index) => index > startsFrom && line.startsWith("## "),
  );
  const sectionEnd = page.findIndex(
    (line, index) => index > sectionStart && line.startsWith("## "),
  );
  const lines = page.slice(0, sectionEnd === -1 ? page.length : sectionEnd);
  const blocks: GuideBlock[] = [];
  for (let index = sectionStart; index < lines.length; index++) {
    const opening = lines[index].match(/^(\s*)(`{3,})(\S*)(.*)$/);
    if (!opening) continue;
    const [, , fence, , meta] = opening;
    let end = index + 1;
    while (end < lines.length && lines[end].trim() !== fence) end++;
    const file = meta.match(/\[(server\.ts|client\.ts)\]/)?.[1] as
      | ProgramFile
      | undefined;
    if (file)
      blocks.push({
        body: lines.slice(index + 1, end).map((line) => line.trim()),
        file,
        line: index + 1,
      });
    index = end;
  }
  return blocks;
}
