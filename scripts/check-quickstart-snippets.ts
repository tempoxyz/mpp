/**
 * Compiles or type-checks the quickstart programs in src/snippets/quickstart
 * against the latest published SDKs.
 *
 * Each program gets a fresh project in a temporary directory, the install
 * commands its page documents, and the language's own checks:
 *
 * - Rust: `cargo check` and `rustfmt --check`
 * - Go: `go vet`, `go build` and `gofmt -l`
 * - Python: `pyright` and `ruff format --check` (through uv)
 *
 * It also checks that the Rust page's `mpp` version pins match the latest
 * crate on crates.io and that the Go pages state the Go version the latest
 * mpp-go module requires.
 *
 * Needs network access, cargo, go, and uv. Pass languages to check a subset:
 * `pnpm check:snippets rust go`.
 */
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, join, resolve } from "node:path";
import {
  type QuickstartSnippet,
  quickstartSnippets,
  snippetsDir,
} from "./quickstart-snippets.ts";

const root = resolve(import.meta.dirname, "..");
const cacheDir = resolve(root, "node_modules/.cache/quickstart-snippets");
const languages = new Set(process.argv.slice(2));
const knownLanguages = new Set(quickstartSnippets.map((s) => s.language));
for (const language of languages)
  if (!knownLanguages.has(language as QuickstartSnippet["language"])) {
    console.error(
      `Unknown language "${language}". Expected one of: ${[...knownLanguages].join(", ")}.`,
    );
    process.exit(1);
  }

function run(command: string, cwd: string, env: Record<string, string> = {}) {
  console.log(`  $ ${command}`);
  const result = spawnSync(command, {
    cwd,
    env: { ...process.env, ...env },
    shell: true,
    stdio: "inherit",
  });
  if (result.status !== 0)
    throw new Error(`\`${command}\` exited with ${result.status}`);
}

function check(snippet: QuickstartSnippet, dir: string) {
  const source = resolve(root, snippetsDir, snippet.source);
  const name = `quickstart-${snippet.language}-${snippet.role}`;

  if (snippet.language === "rust") {
    run(`cargo init --quiet --vcs none --name ${name}`, dir);
    for (const command of snippet.install) run(command, dir);
    copyFileSync(source, join(dir, "src/main.rs"));
    run("rustfmt --check --edition 2024 src/main.rs", dir);
    run("cargo check --quiet", dir, {
      CARGO_TARGET_DIR: join(cacheDir, "cargo-target"),
    });
    return;
  }

  if (snippet.language === "go") {
    run(`go mod init example.com/${name}`, dir);
    for (const command of snippet.install) run(command, dir);
    copyFileSync(source, join(dir, "main.go"));
    run('test -z "$(gofmt -l main.go)" || (gofmt -d main.go; exit 1)', dir);
    run("go vet .", dir);
    run(`go build -o ${join(dir, name)} .`, dir);
    return;
  }

  const file = basename(source);
  const venv = join(dir, ".venv");
  run(`uv venv --quiet --seed ${venv}`, dir);
  const env = {
    PATH: `${join(venv, "bin")}${delimiter}${process.env.PATH}`,
    VIRTUAL_ENV: venv,
  };
  for (const command of snippet.install) run(command, dir, env);
  copyFileSync(source, join(dir, file));
  run(`uvx ruff format --check ${file}`, dir);
  run(`uvx pyright --pythonpath ${join(venv, "bin/python")} ${file}`, dir, env);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "mpp.dev docs snippet check" },
  });
  if (!response.ok) throw new Error(`GET ${url} returned ${response.status}`);
  return response.text();
}

async function checkVersions(): Promise<string[]> {
  const problems: string[] = [];
  const pages = (language: QuickstartSnippet["language"]) => [
    ...new Set(
      quickstartSnippets
        .filter((snippet) => snippet.language === language)
        .flatMap((snippet) => snippet.pages),
    ),
  ];

  if (languages.size === 0 || languages.has("rust")) {
    const crate = JSON.parse(
      await fetchText("https://crates.io/api/v1/crates/mpp"),
    ) as { crate: { max_stable_version: string } };
    const latest = crate.crate.max_stable_version;
    const [major, minor] = latest.split(".");
    const compatible = major === "0" ? `0.${minor}` : major;
    for (const page of pages("rust")) {
      const content = readFileSync(resolve(root, page), "utf8");
      for (const [, version] of content.matchAll(
        /\bmpp = \{ version = "([^"]+)"/g,
      )) {
        const [pinMajor, pinMinor] = version.split(".");
        const pinned = pinMajor === "0" ? `0.${pinMinor}` : pinMajor;
        if (pinned !== compatible)
          problems.push(
            `${page}: mpp version "${version}" doesn't match the latest crate ${latest}`,
          );
      }
    }
  }

  if (languages.size === 0 || languages.has("go")) {
    const module = "https://proxy.golang.org/github.com/tempoxyz/mpp-go/@v";
    const { Version } = JSON.parse(
      await fetchText(`${module.slice(0, -3)}/@latest`),
    ) as { Version: string };
    const goMod = await fetchText(`${module}/${Version}.mod`);
    const goVersion = goMod.match(/^go (\S+)$/m)?.[1];
    for (const page of pages("go")) {
      const content = readFileSync(resolve(root, page), "utf8");
      if (goVersion && !content.includes(`Go ${goVersion} or newer`))
        problems.push(
          `${page}: mpp-go ${Version} requires Go ${goVersion}; state "Go ${goVersion} or newer"`,
        );
    }
  }

  return problems;
}

mkdirSync(cacheDir, { recursive: true });
const failures: string[] = await checkVersions();

for (const snippet of quickstartSnippets) {
  if (languages.size > 0 && !languages.has(snippet.language)) continue;
  console.log(`\n${snippet.source}`);
  const dir = mkdtempSync(join(tmpdir(), "mpp-quickstart-"));
  try {
    check(snippet, dir);
  } catch (error) {
    failures.push(`${snippet.source}: ${(error as Error).message}`);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

if (failures.length > 0) {
  console.error(`\nQuickstart snippet checks failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nAll quickstart snippets passed.");
