import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import remarkSnippetDiff, { renderDiff } from "./remark-snippet-diff.ts";

const base = [
  "import { a } from 'a'",
  "",
  "const one = 1",
  "const two = 2",
  "const three = 3",
  "const four = 4",
  "const five = 5",
  "",
  "run()",
  "",
].join("\n");

describe("renderDiff", () => {
  it("marks added and removed lines with context and elisions", () => {
    const target = base
      .replace("import { a } from 'a'", "import { a, b } from 'a'")
      .replace("run()", "run(b)");
    expect(renderDiff(base, target)).toBe(
      [
        "import { a } from 'a' // [!code --]",
        "import { a, b } from 'a' // [!code ++]",
        "// ...",
        "run() // [!code --]",
        "run(b) // [!code ++]",
      ].join("\n"),
    );
  });

  it("shows only the changes in a region and strips its markers", () => {
    const target = [
      "import { a } from 'a'",
      "// [!region step-1]",
      "import { b } from 'b'",
      "// [!endregion step-1]",
      "",
      "const one = 1",
      "const two = 2",
      "const three = 3",
      "const four = 4",
      "const five = 5",
      "// [!region step-2]",
      "const six = b(5)",
      "// [!endregion step-2]",
      "",
      "run()",
    ].join("\n");
    expect(renderDiff(base, target, { region: "step-2" })).toBe(
      ["const five = 5", "const six = b(5) // [!code ++]"].join("\n"),
    );
    expect(renderDiff(base, target, { region: "step-1" })).toBe(
      ["import { a } from 'a'", "import { b } from 'b' // [!code ++]"].join(
        "\n",
      ),
    );
  });

  it("shows adjacent steps' lines as context, not as changes", () => {
    const target = [
      "import { a } from 'a'",
      "// [!region step-1]",
      "import { b } from 'b'",
      "// [!endregion step-1]",
      "// [!region step-2]",
      "import { c } from 'c'",
      "// [!endregion step-2]",
      ...base.split("\n").slice(1),
    ].join("\n");
    expect(renderDiff(base, target, { region: "step-1" })).toBe(
      [
        "import { a } from 'a'",
        "import { b } from 'b' // [!code ++]",
        "import { c } from 'c'",
      ].join("\n"),
    );
    expect(renderDiff(base, target, { region: "step-2" })).toBe(
      ["import { b } from 'b'", "import { c } from 'c' // [!code ++]"].join(
        "\n",
      ),
    );
  });

  it("gives each step only the removals its own lines replace", () => {
    const target = base
      .replace(
        "const one = 1",
        "// [!region step-1]\nconst one = 10\n// [!endregion step-1]",
      )
      .replace(
        "const two = 2",
        "// [!region step-2]\nconst two = 20\n// [!endregion step-2]",
      );
    expect(renderDiff(base, target, { context: 0, region: "step-2" })).toBe(
      ["const two = 2 // [!code --]", "const two = 20 // [!code ++]"].join(
        "\n",
      ),
    );
  });

  it("keeps a removal replaced only by blank lines", () => {
    const target = base.replace(
      "run()",
      "// [!region step]\n\n// [!endregion step]",
    );
    expect(renderDiff(base, target, { region: "step" })).toContain(
      "run() // [!code --]",
    );
  });

  it("shows a duplicated line inserted by a region", () => {
    const before = ["a()", "b()", ""].join("\n");
    const after = [
      "a()",
      "// [!region s]",
      "a()",
      "// [!endregion s]",
      "b()",
    ].join("\n");
    expect(renderDiff(before, after, { region: "s" })).toContain(
      "a() // [!code ++]",
    );
  });

  it("gives a region its block that starts like the block after it", () => {
    const before = ["app.get(", "  '/a',", ")", "", "serve()"].join("\n");
    const after = [
      "// [!region s]",
      "app.get(",
      "  '/b',",
      ")",
      "",
      "// [!endregion s]",
      "app.get(",
      "  '/a',",
      ")",
      "",
      "serve()",
    ].join("\n");
    expect(renderDiff(before, after, { region: "s" })).toBe(
      [
        "app.get( // [!code ++]",
        "  '/b', // [!code ++]",
        ") // [!code ++]",
        "",
        "app.get(",
      ].join("\n"),
    );
  });

  it("keeps a region's closing line when the next step's block repeats it", () => {
    const before = ["function a() {", "  x()", "}", "", "serve()"].join("\n");
    const after = [
      "// [!region s]",
      "function a() {",
      "  x()",
      "  y()",
      "}",
      "// [!endregion s]",
      "",
      "function b() {",
      "}",
      "",
      "serve()",
    ].join("\n");
    expect(renderDiff(before, after, { region: "s" })).toBe(
      ["  x()", "  y() // [!code ++]", "}"].join("\n"),
    );
  });

  it("gives a region a line it adds above an identical line", () => {
    const after = ["// [!region s]", "a()", "// [!endregion s]", "a()", "b()"];
    expect(renderDiff("a()\nb()\n", after.join("\n"), { region: "s" })).toBe(
      ["a() // [!code ++]", "a()"].join("\n"),
    );
  });

  it("shows removals marked by an empty region", () => {
    const after = base
      .replace("const two = 2\n", "// [!region s]\n// [!endregion s]\n")
      .replace(
        "const one = 1",
        "// [!region t]\nconst one = 1\n// [!endregion t]",
      );
    expect(renderDiff(base, after, { region: "s" })).toBe(
      ["const one = 1", "const two = 2 // [!code --]", "const three = 3"].join(
        "\n",
      ),
    );
  });

  it("rejects an unclosed region and reads CRLF files", () => {
    expect(() =>
      renderDiff(base, `${base}// [!region s]\nx()\n`, { region: "s" }),
    ).toThrow("not closed");
    expect(() =>
      renderDiff(base, `// [!endregion s]\n${base}// [!region s]\n`, {
        region: "s",
      }),
    ).toThrow("ends before it starts");
    expect(
      renderDiff(base.replace(/\n/g, "\r\n"), base.replace("run()", "go()")),
    ).toBe(["", "run() // [!code --]", "go() // [!code ++]"].join("\n").trim());
  });

  it("keeps a removal when its replacement starts with a blank line", () => {
    const target = base.replace(
      "run()",
      ["", "// [!region step]", "run(b)", "// [!endregion step]"].join("\n"),
    );
    expect(renderDiff(base, target, { region: "step" })).toBe(
      ["run() // [!code --]", "", "run(b) // [!code ++]"].join("\n"),
    );
  });

  it("collects a region that appears more than once", () => {
    const target = [
      "import { a } from 'a'",
      "// [!region step]",
      "import { b } from 'b'",
      "// [!endregion step]",
      ...base.split("\n").slice(1, 8),
      "// [!region step]",
      "b()",
      "// [!endregion step]",
      "run()",
    ].join("\n");
    expect(renderDiff(base, target, { context: 0, region: "step" })).toBe(
      [
        "import { b } from 'b' // [!code ++]",
        "// ...",
        "b() // [!code ++]",
      ].join("\n"),
    );
  });

  it("shows an inserted block whole, not shifted by an identical line", () => {
    const before = ["app.get(", "  '/a',", ")", "", "serve()"].join("\n");
    const after = [
      "app.get(",
      "  '/new',",
      ")",
      "",
      "app.get(",
      "  '/a',",
      ")",
      "",
      "serve()",
    ].join("\n");
    expect(renderDiff(before, after)).toBe(
      [
        "app.get( // [!code ++]",
        "  '/new', // [!code ++]",
        ") // [!code ++]",
        "",
        "app.get(",
      ].join("\n"),
    );
    const methods = ["methods: [", "  a({", "  }),", "],"].join("\n");
    expect(renderDiff(methods, methods.replace("],", "  b({\n  }),\n],"))).toBe(
      ["  }),", "  b({ // [!code ++]", "  }), // [!code ++]", "],"].join("\n"),
    );
  });

  it("uses the comment syntax it is given", () => {
    expect(renderDiff("a = 1\n", "a = 2\n", { comment: "#" })).toBe(
      ["a = 1 # [!code --]", "a = 2 # [!code ++]"].join("\n"),
    );
    // A `#` notation inside a comment-only line would mark the next line.
    expect(renderDiff("a = 1\n", "# one\na = 1\n", { comment: "#" })).toBe(
      ["# one // [!code ++]", "a = 1"].join("\n"),
    );
  });

  it("fails on a missing region or no changes", () => {
    expect(() => renderDiff(base, base, { region: "nope" })).toThrow(
      'no region "nope"',
    );
    expect(() => renderDiff(base, base)).toThrow("no changes");
  });
});

describe("remarkSnippetDiff", () => {
  it("expands a marker from files under srcDir, keeping its indentation", () => {
    const srcDir = mkdtempSync(join(tmpdir(), "snippet-diff-"));
    mkdirSync(join(srcDir, "snippets"));
    writeFileSync(join(srcDir, "snippets/base.ts"), "const a = 1\n");
    writeFileSync(join(srcDir, "snippets/target.ts"), "const a = 2\n");
    const code = {
      lang: "ts",
      type: "code",
      value: "   // [!diff ~/snippets/base.ts ~/snippets/target.ts]",
    };
    remarkSnippetDiff({ srcDir })({ children: [code], type: "root" });
    expect(code.value).toBe(
      ["   const a = 1 // [!code --]", "   const a = 2 // [!code ++]"].join(
        "\n",
      ),
    );
  });

  it("fails on a missing file", () => {
    const code = {
      type: "code",
      value: "// [!diff ~/missing.ts ~/missing.ts]",
    };
    expect(() =>
      remarkSnippetDiff({ srcDir: tmpdir() })({
        children: [code],
        type: "root",
      }),
    ).toThrow("can't read ~/missing.ts");
  });
});
