/**
 * Remark plugin: `// [!diff ~/base.ts ~/target.ts]` in a code block expands to
 * the changes from base to target, with Shiki's `[!code ++]` and
 * `[!code --]` notation and a few unchanged lines around each change.
 *
 * The target is a complete, runnable program, so a page never holds code of
 * its own: edit the program and the page follows. Add `:region` to the target
 * to show only the changes inside `// [!region name]` … `// [!endregion name]`
 * (a region may appear several times), for guides that make their changes
 * over several steps. Region markers are stripped from both files.
 *
 * Paths starting with `~/` resolve from `srcDir`, as Vocs includes do. A
 * missing file or region, or a diff with no changes, fails the build.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export type Options = {
  /** Unchanged lines shown before and after each change. Default 1. */
  context?: number;
  /** Directory `~/` resolves to. Default `src` in the working directory. */
  srcDir?: string;
};

type Node = {
  children?: Node[];
  lang?: string | null;
  type: string;
  value?: string;
};

const MARKER = /^(\s*)\/\/ \[!diff (\S+) (\S+)\]\s*$/;
const REGION = /^\s*(?:\/\/|#)\s*\[!(region|endregion) (.+?)\]\s*$/;

export default function remarkSnippetDiff(options: Options = {}) {
  const srcDir = resolve(options.srcDir ?? "src");
  const read = (path: string) => {
    const file = path.startsWith("~/")
      ? join(srcDir, path.slice(2))
      : resolve(path);
    try {
      return readFileSync(file, "utf8");
    } catch {
      throw new Error(`[!diff] can't read ${path} (${file})`);
    }
  };
  return (tree: Node) => {
    const visit = (node: Node) => {
      if (node.type === "code" && node.value?.includes("// [!diff ")) {
        node.value = node.value
          .split("\n")
          .map((line) => {
            const match = line.match(MARKER);
            if (!match) return line;
            const [, indent, base, targetRef] = match;
            const [target, region] = targetRef.split(":");
            return renderDiff(read(base), read(target), {
              comment: commentFor(node.lang),
              context: options.context,
              region,
            })
              .split("\n")
              .map((out) => (out ? indent + out : out))
              .join("\n");
          })
          .join("\n");
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}

const hashComment = new Set([
  "bash",
  "py",
  "python",
  "rb",
  "ruby",
  "sh",
  "shell",
  "toml",
  "yaml",
  "yml",
]);

function commentFor(lang: string | null | undefined) {
  return hashComment.has(lang ?? "") ? "#" : "//";
}

type Op = { inRegion: boolean; kind: " " | "+" | "-"; text: string };

/**
 * Renders the changes from `base` to `target` as a code block body with
 * `[!code ++]` and `[!code --]` notation, `context` unchanged lines around
 * each change and an elision comment between separate changes.
 */
export function renderDiff(
  base: string,
  target: string,
  options: { comment?: string; context?: number; region?: string } = {},
): string {
  const { comment = "//", context = 1, region } = options;
  const before = stripRegions(base).lines;
  const after = stripRegions(target, region);
  if (region && !after.found)
    throw new Error(`[!diff] no region "${region}" in the target file`);

  const ops = slide(diffLines(before, after.lines, after.inRegion));
  // A change is a run of added and removed lines. With a region, show the
  // changes that add a line inside it, or only remove lines next to it.
  // Within a change, show only this region's added lines and the removals
  // they replace, so a neighbouring step's lines never show as this step's.
  const changes: { lines: number[] }[] = [];
  for (let i = 0; i < ops.length; ) {
    if (ops[i].kind === " ") {
      i++;
      continue;
    }
    let end = i;
    while (end < ops.length && ops[end].kind !== " ") end++;
    const added = ops.slice(i, end).filter((op) => op.kind === "+");
    const selected = !region
      ? true
      : added.length > 0
        ? added.some((op) => op.inRegion)
        : Boolean(ops[end]?.inRegion || ops[i - 1]?.inRegion);
    if (selected) {
      const lines: number[] = [];
      for (let k = i; k < end; k++) {
        if (!region || added.length === 0) lines.push(k);
        else if (ops[k].kind === "+") {
          if (ops[k].inRegion) lines.push(k);
        } else {
          // A removal belongs with the first non-blank added line after it,
          // or else the last one before it.
          const isOwner = (op: Op) => op.kind === "+" && op.text.trim() !== "";
          let owner = ops.slice(k, end).find(isOwner);
          owner ??= ops.slice(i, k).reverse().find(isOwner);
          if (owner?.inRegion) lines.push(k);
        }
      }
      // Blank added lines outside the region go with the change beside them.
      const keep = new Set(lines);
      const blank = (k: number) => ops[k].kind === "+" && !ops[k].text.trim();
      for (let k = i; k < end; k++)
        if (blank(k) && keep.has(k - 1)) keep.add(k);
      for (let k = end - 1; k >= i; k--)
        if (blank(k) && keep.has(k + 1)) keep.add(k);
      changes.push({ lines: [...keep].sort((a, b) => a - b) });
    }
    i = end;
  }
  if (changes.length === 0)
    throw new Error(
      `[!diff] no changes${region ? ` in region "${region}"` : ""}`,
    );

  // Context is unchanged lines only, so it never shows another step's change.
  const shown = new Set<number>();
  for (const { lines } of changes) {
    for (const i of lines) shown.add(i);
    const start = lines[0];
    const end = lines[lines.length - 1] + 1;
    for (let i = start - 1; i >= start - context && ops[i]?.kind === " "; i--)
      shown.add(i);
    for (let i = end; i < end + context && ops[i]?.kind === " "; i++)
      shown.add(i);
  }

  const out: string[] = [];
  let last = -1;
  for (const i of [...shown].sort((a, b) => a - b)) {
    if (last !== -1 && i !== last + 1) {
      const indent = ops[i].text.match(/^\s*/)?.[0] ?? "";
      out.push(`${indent}${comment} ...`);
    }
    const { kind, text } = ops[i];
    const note = kind === "+" ? "++" : "--";
    // Blank lines carry no notation, so a page never shows a bare marker.
    out.push(
      kind === " " || !text.trim()
        ? text
        : `${text} ${comment} [!code ${note}]`,
    );
    last = i;
  }
  // Drop blank context at the edges and around elisions.
  const elision = `${comment} ...`;
  return out
    .filter((line, i) => {
      if (line.trim()) return true;
      const prev = out[i - 1]?.trim();
      const next = out[i + 1]?.trim();
      return (
        prev !== undefined &&
        next !== undefined &&
        prev !== elision &&
        next !== elision
      );
    })
    .join("\n");
}

function stripRegions(code: string, region?: string) {
  const lines: string[] = [];
  const inRegion: boolean[] = [];
  let depth = 0;
  let found = false;
  for (const line of code.replace(/\n$/, "").split("\n")) {
    const match = line.match(REGION);
    if (match) {
      if (match[2] === region) {
        depth += match[1] === "region" ? 1 : -1;
        found = true;
      }
      continue;
    }
    lines.push(line);
    inRegion.push(depth > 0);
  }
  return { found, inRegion, lines };
}

/**
 * Moves each run of only added or only removed lines to where it reads best:
 * a diff can often place a block one line up or down (`app.get(` ... `)`
 * before or after an identical line). Prefers a run whose first line is not
 * blank and is least indented, so whole blocks show as one change.
 */
function slide(ops: Op[]): Op[] {
  // Lower is better: a run that starts a block (after a blank line, at the
  // least indentation) and doesn't open with a blank line or a closing
  // bracket. Ties go to the later position.
  const score = (at: number) => {
    const text = ops[at].text.trim();
    if (!text) return 1000;
    const indent = ops[at].text.match(/^\s*/)?.[0].length ?? 0;
    return (
      indent * 2 +
      (ops[at - 1]?.text.trim() ? 1 : 0) +
      (/^[)\]}]/.test(text) ? 100 : 0)
    );
  };
  const shift = (from: number, to: number) => {
    // ops[from] (unchanged) and ops[to] (changed) hold the same text: swap
    // their kinds, keeping each target line's region flag with its line.
    const changed = ops[to];
    const same = ops[from];
    ops[from] = { ...changed, text: same.text };
    ops[to] = { ...same, text: changed.text };
    if (changed.kind === "-") {
      ops[from].inRegion = false;
      ops[to].inRegion = same.inRegion;
    }
  };
  for (let start = 0; start < ops.length; ) {
    const { kind } = ops[start];
    let end = start;
    while (end < ops.length && ops[end].kind === kind) end++;
    if (
      kind === " " ||
      ops[end]?.kind === (kind === "+" ? "-" : "+") ||
      ops[start - 1]?.kind === (kind === "+" ? "-" : "+")
    ) {
      start = end;
      continue;
    }
    while (
      ops[start - 1]?.kind === " " &&
      ops[start - 1].text === ops[end - 1].text
    ) {
      shift(start - 1, end - 1);
      start--;
      end--;
    }
    let best = start;
    let bestScore = score(start);
    let s = start;
    let e = end;
    while (ops[e]?.kind === " " && ops[e].text === ops[s].text) {
      shift(e, s);
      s++;
      e++;
      if (score(s) <= bestScore) {
        best = s;
        bestScore = score(s);
      }
    }
    while (s > best) {
      shift(s - 1, e - 1);
      s--;
      e--;
    }
    start = e;
  }
  return ops;
}

/** Line diff by longest common subsequence; snippet files are small. */
function diffLines(
  before: string[],
  after: string[],
  inRegion: boolean[],
): Op[] {
  const n = before.length;
  const m = after.length;
  const lcs = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i][j] =
        before[i] === after[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && before[i] === after[j]) {
      ops.push({ inRegion: inRegion[j], kind: " ", text: after[j] });
      i++;
      j++;
    } else if (i < n && (j === m || lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ inRegion: false, kind: "-", text: before[i] });
      i++;
    } else {
      ops.push({ inRegion: inRegion[j], kind: "+", text: after[j] });
      j++;
    }
  }
  return ops;
}
