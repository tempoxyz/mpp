import { describe, expect, it } from "vitest";
import { collectNpmInstallBlocks, npmInstallBlocks } from "./npm-installs.ts";

describe("npmInstallBlocks", () => {
  it("returns the npm install commands of each bash fence in order", () => {
    const content = [
      ":::code-group",
      "```bash [npm]",
      "$ npm install mppx viem",
      "$ npm install accounts",
      "```",
      "```bash [pnpm]",
      "$ pnpm add accounts mppx viem",
      "```",
      ":::",
      "",
      "```bash [test.sh]",
      "$ npm install -g mppx # the CLI",
      "$ mppx --help",
      "```",
      "",
      "```ts",
      "// $ npm install nothing",
      "```",
    ].join("\n");

    expect(npmInstallBlocks(content, "page.mdx")).toEqual([
      {
        commands: ["npm install mppx viem", "npm install accounts"],
        line: 2,
        page: "page.mdx",
      },
      { commands: ["npm install -g mppx"], line: 11, page: "page.mdx" },
    ]);
  });

  it("finds the client quickstart install commands", () => {
    const blocks = collectNpmInstallBlocks(
      new URL("..", import.meta.url).pathname,
    ).filter((block) => block.page === "src/pages/quickstart/client.mdx");
    expect(blocks.map((block) => block.commands)).toContainEqual([
      "npm install mppx viem",
    ]);
  });
});
