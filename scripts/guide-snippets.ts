import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * Guides that start from the baseline server and client keep their finished
 * programs in src/snippets/guides/<guide>/. A guide that leaves a file
 * unchanged has no copy of it and runs the baseline file instead.
 */
export const root = resolve(import.meta.dirname, "..");
export const baselineDir = join(root, "src/snippets/baseline");
export const guideSnippetsDir = join(root, "src/snippets/guides");
export const guidesDir = join(root, "src/pages/guides");

export const programFiles = ["server.ts", "client.ts"] as const;
export type ProgramFile = (typeof programFiles)[number];

export type Hunk = {
  /** The file the hunk edits, from the fence title. */
  file: ProgramFile;
  /** 1-based line of the opening fence in the guide page. */
  line: number;
  /** Lines the hunk removes from the starting file. */
  removed: string[];
  /** Runs of consecutive lines the finished file contains, split at elisions. */
  after: string[][];
};

const ADDED = /\s*\/\/ \[!code \+\+\]\s*$/;
const REMOVED = /\s*\/\/ \[!code --\]\s*$/;
const ELISION = /^\s*(?:\/\/\s*)?(?:\.\.\.|…)\s*$/;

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
 * Diff blocks titled server.ts or client.ts in the section that follows
 * `<BaselineStartsFrom />`, where a guide changes the baseline.
 */
export function guideHunks(guide: string): Hunk[] {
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
  const hunks: Hunk[] = [];
  for (let index = sectionStart; index < lines.length; index++) {
    const opening = lines[index].match(/^(\s*)(`{3,})(\S*)(.*)$/);
    if (!opening) continue;
    const [, indent, fence, , meta] = opening;
    let end = index + 1;
    while (end < lines.length && lines[end].trim() !== fence) end++;
    const body = lines
      .slice(index + 1, end)
      .map((line) => line.slice(indent.length));
    const file = meta.match(/\[(server\.ts|client\.ts)\]/)?.[1] as
      | ProgramFile
      | undefined;
    if (file && body.some((line) => ADDED.test(line) || REMOVED.test(line))) {
      const after: string[][] = [[]];
      for (const line of body) {
        if (REMOVED.test(line)) continue;
        if (ELISION.test(line)) after.push([]);
        else after[after.length - 1].push(line.replace(ADDED, ""));
      }
      hunks.push({
        after: after.filter((run) => run.length > 0),
        file,
        line: index + 1,
        removed: body
          .filter((line) => REMOVED.test(line))
          .map((line) => line.replace(REMOVED, "")),
      });
    }
    index = end;
  }
  return hunks;
}

/** The finished program for a guide, or the baseline file it leaves unchanged. */
export function guideProgram(guide: string, file: ProgramFile): string {
  const own = join(guideSnippetsDir, guide, file);
  return readFileSync(existsSync(own) ? own : join(baselineDir, file), "utf8");
}

export function baselineProgram(file: ProgramFile): string {
  return readFileSync(join(baselineDir, file), "utf8");
}

const normalize = (line: string) => line.trim().replace(/\s+/g, " ");

/** Whether `program` contains `run` as consecutive lines, ignoring indentation. */
export function containsRun(program: string, run: string[]): boolean {
  const lines = program.split("\n").map(normalize);
  const wanted = run.map(normalize);
  for (let start = 0; start + wanted.length <= lines.length; start++)
    if (wanted.every((line, offset) => lines[start + offset] === line))
      return true;
  return false;
}

export function containsLine(program: string, line: string): boolean {
  return program
    .split("\n")
    .some((candidate) => normalize(candidate) === normalize(line));
}
