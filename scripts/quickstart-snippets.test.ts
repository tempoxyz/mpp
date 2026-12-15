import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  includeMarker,
  quickstartSnippets,
  snippetsDir,
} from "./quickstart-snippets.ts";

const root = resolve(import.meta.dirname, "..");

/** Lists files, skipping dot entries such as local tool caches. */
function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".")) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

describe("quickstart snippets", () => {
  it("lists every file in the snippets directory", () => {
    const files = listFiles(resolve(root, snippetsDir))
      .map((file) => relative(resolve(root, snippetsDir), file))
      .sort();
    expect(files).toEqual(
      quickstartSnippets.map((snippet) => snippet.source).sort(),
    );
  });

  for (const snippet of quickstartSnippets) {
    for (const page of snippet.pages) {
      const content = readFileSync(resolve(root, page), "utf8");

      it(`${page} includes ${snippet.source}`, () => {
        expect(content).toContain(includeMarker(snippet));
      });

      it(`${page} documents the install commands for ${snippet.source}`, () => {
        for (const command of snippet.install)
          expect(content).toContain(`$ ${command}`);
      });
    }
  }

  it("uses Tempo testnet (Moderato) in every program", () => {
    for (const snippet of quickstartSnippets) {
      const source = readFileSync(
        resolve(root, snippetsDir, snippet.source),
        "utf8",
      );
      expect(source, snippet.source).toMatch(/42431|rpc\.moderato\.tempo\.xyz/);
      expect(source, snippet.source).not.toMatch(
        /https:\/\/rpc\.tempo\.xyz|\b4217\b/,
      );
    }
  });
});
