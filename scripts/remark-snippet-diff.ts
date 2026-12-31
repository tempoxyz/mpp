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
            const [target, region, ...rest] = targetRef.split(":");
            if (rest.length) throw new Error(`[!diff] bad target ${targetRef}`);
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

  const ops = slide(
    diffLines(
      region
        ? beforeRegion(before, after.lines, after.inRegion, after.marks)
        : before,
      after.lines,
    ),
  );
  const changes: { end: number; start: number }[] = [];
  for (let i = 0; i < ops.length; ) {
    if (ops[i].kind === " ") {
      i++;
      continue;
    }
    let end = i;
    while (end < ops.length && ops[end].kind !== " ") end++;
    changes.push({ end, start: i });
    i = end;
  }
  if (changes.length === 0)
    throw new Error(
      `[!diff] no changes${region ? ` in region "${region}"` : ""}`,
    );

  const shown = new Set<number>();
  for (const { end, start } of changes) {
    for (let i = start; i < end; i++) shown.add(i);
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
    // Blank lines carry no notation, so a page never shows a bare marker. A
    // line that is only a comment takes a `//` notation, which Shiki splits
    // off the comment; inside one `#` comment it would mark the next line.
    const mark = text.trim().startsWith(comment) ? "//" : comment;
    out.push(
      kind === " " || !text.trim() ? text : `${text} ${mark} [!code ${note}]`,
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

/**
 * The file as it stands before a region's step: the finished program without
 * the region's added lines, and with the lines the step removes. Diffing it
 * against the finished program shows exactly that step's changes, so other
 * steps' lines appear only as unchanged context.
 */
function beforeRegion(
  base: string[],
  target: string[],
  inRegion: boolean[],
  marks: Set<number>,
) {
  const ops = alignToRegion(diffLines(base, target, inRegion));
  const out: string[] = [];
  // Target lines before ops[i], to place a run against the region markers.
  let line = 0;
  for (let i = 0; i < ops.length; ) {
    if (ops[i].kind === " ") {
      out.push(ops[i].text);
      i++;
      line++;
      continue;
    }
    let end = i;
    while (end < ops.length && ops[end].kind !== " ") end++;
    const run = ops.slice(i, end);
    const added = run.filter((op) => op.kind === "+");
    // Removals pair in order with the non-blank added lines that replace
    // them (extra removals go with the last one), and belong to that line's
    // step. A run that only removes belongs to the region it borders, or
    // to an empty region marking where the lines were.
    const code = added.filter((op) => op.text.trim());
    const removals = run.filter((op) => op.kind === "-");
    const owners = removals.map(
      (_, k) => code[Math.min(k, code.length - 1)] ?? added[0],
    );
    const borders = Boolean(
      ops[i - 1]?.inRegion || ops[end]?.inRegion || marks.has(line),
    );
    // Blank added lines next to the region's lines belong to its step too.
    const mine = run.map((op) => op.kind === "+" && op.inRegion);
    const blank = (k: number) => run[k].kind === "+" && !run[k].text.trim();
    for (let k = 1; k < run.length; k++)
      if (blank(k) && mine[k - 1]) mine[k] = true;
    for (let k = run.length - 2; k >= 0; k--)
      if (blank(k) && mine[k + 1]) mine[k] = true;
    if (!added.length) {
      if (borders) out.push(...run.map((op) => op.text));
    } else {
      // Each kept removal goes where the line that replaces it goes.
      run.forEach((op, k) => {
        if (op.kind !== "+") return;
        if (op.inRegion)
          removals.forEach((removal, r) => {
            if (owners[r] === op) out.push(removal.text);
          });
        if (!mine[k]) out.push(op.text);
      });
    }
    line += added.length;
    i = end;
  }
  return out;
}

/**
 * Moves each run of only added lines that a diff could also place wholly
 * inside the region there, so a step that adds a line already in the file
 * (`app.get(` above another `app.get(`) still owns its copy. A run that
 * would land only partly in the region stays put: it would take lines the
 * region already had. Each op keeps its target line's `inRegion`; only the
 * kinds move.
 */
function alignToRegion(ops: Op[]): Op[] {
  for (let start = 0; start < ops.length; ) {
    if (ops[start].kind !== "+") {
      start++;
      continue;
    }
    let end = start;
    while (ops[end]?.kind === "+") end++;
    if (
      ops[start - 1]?.kind === "-" ||
      ops[end]?.kind === "-" ||
      ops.slice(start, end).every((op) => op.inRegion)
    ) {
      start = end;
      continue;
    }
    const length = end - start;
    let first = start;
    while (
      ops[first - 1]?.kind === " " &&
      ops[first - 1].text === ops[first - 1 + length].text
    )
      first--;
    let last = start;
    while (
      ops[last + length]?.kind === " " &&
      ops[last + length].text === ops[last].text
    )
      last++;
    const inside = (at: number) =>
      ops.slice(at, at + length).every((op) => op.inRegion);
    let best = start;
    for (let at = first; at <= last; at++)
      if (
        inside(at) &&
        (!inside(best) || Math.abs(at - start) < Math.abs(best - start))
      )
        best = at;
    for (let at = first; at < last + length; at++)
      ops[at].kind = at >= best && at < best + length ? "+" : " ";
    start = last + length;
  }
  return ops;
}

function stripRegions(code: string, region?: string) {
  const lines: string[] = [];
  const inRegion: boolean[] = [];
  // Where the region's markers sit, as the index of the line after each.
  const marks = new Set<number>();
  let depth = 0;
  let found = false;
  for (const line of code
    .replace(/\r\n/g, "\n")
    .replace(/\n$/, "")
    .split("\n")) {
    const match = line.match(REGION);
    if (match) {
      if (match[2] === region) {
        depth += match[1] === "region" ? 1 : -1;
        found = true;
        marks.add(lines.length);
        if (depth < 0)
          throw new Error(`[!diff] region "${region}" ends before it starts`);
      }
      continue;
    }
    lines.push(line);
    inRegion.push(depth > 0);
  }
  if (depth !== 0) throw new Error(`[!diff] region "${region}" is not closed`);
  return { found, inRegion, lines, marks };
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
    // their kinds.
    [ops[from], ops[to]] = [ops[to], ops[from]];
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
  inRegion: boolean[] = [],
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
      ops.push({ inRegion: inRegion[j] ?? false, kind: " ", text: after[j] });
      i++;
      j++;
    } else if (i < n && (j === m || lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ inRegion: false, kind: "-", text: before[i] });
      i++;
    } else {
      ops.push({ inRegion: inRegion[j] ?? false, kind: "+", text: after[j] });
      j++;
    }
  }
  return ops;
}
