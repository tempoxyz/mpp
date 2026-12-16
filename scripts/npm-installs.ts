/**
 * Finds the `npm install` commands the docs pages show.
 *
 * `pnpm check:installs` runs each block's commands in a fresh npm project, so a
 * documented install line that npm can't resolve fails before readers hit it.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

export type NpmInstallBlock = {
  /** `npm install` commands in the order the block shows them. */
  commands: string[];
  /** 1-based line of the block's opening fence. */
  line: number;
  page: string;
};

/** Returns the `npm install` commands of each `bash` fence in an MDX page. */
export function npmInstallBlocks(
  content: string,
  page: string,
): NpmInstallBlock[] {
  const blocks: NpmInstallBlock[] = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!/^```bash\b/.test(lines[i])) continue;
    const start = i;
    const commands: string[] = [];
    for (i++; i < lines.length && !lines[i].startsWith("```"); i++) {
      const command = lines[i].match(/^\$\s+(npm (?:install|i)\b[^#]*)/)?.[1];
      if (command) commands.push(command.trim());
    }
    if (commands.length > 0) blocks.push({ commands, line: start + 1, page });
  }
  return blocks;
}

/**
 * Collects install blocks from every page under `pagesDir`. Blog posts are
 * dated records and keep the commands they shipped with.
 */
export function collectNpmInstallBlocks(
  root: string,
  pagesDir = "src/pages",
): NpmInstallBlock[] {
  const blocks: NpmInstallBlock[] = [];
  const visit = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "blog") visit(path);
      } else if (entry.name.endsWith(".mdx")) {
        const page = relative(root, path);
        blocks.push(...npmInstallBlocks(readFileSync(path, "utf8"), page));
      }
    }
  };
  visit(join(root, pagesDir));
  return blocks.sort((a, b) => a.page.localeCompare(b.page) || a.line - b.line);
}
