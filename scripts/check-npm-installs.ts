/**
 * Runs every `npm install` command the docs pages show, one block at a time,
 * in a fresh npm project in a temporary directory. Global installs (`-g`) go
 * to a prefix inside that directory.
 *
 * Needs network access and npm. Pass page paths to check a subset:
 * `pnpm check:installs src/pages/quickstart/client.mdx`.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import {
  collectNpmInstallBlocks,
  type NpmInstallBlock,
} from "./npm-installs.ts";

const root = resolve(import.meta.dirname, "..");
const pages = new Set(
  process.argv.slice(2).map((page) => relative(root, resolve(page))),
);
const concurrency = Number(process.env.CHECK_INSTALLS_CONCURRENCY ?? 4);
if (!Number.isInteger(concurrency) || concurrency < 1) {
  console.error("CHECK_INSTALLS_CONCURRENCY must be a positive integer.");
  process.exit(1);
}

const allBlocks = collectNpmInstallBlocks(root);
for (const page of pages)
  if (!allBlocks.some((block) => block.page === page)) {
    console.error(`${page} has no npm install commands.`);
    process.exit(1);
  }
const blocks = allBlocks.filter(
  (block) => pages.size === 0 || pages.has(block.page),
);
/**
 * Blocks that don't stand alone, keyed by their commands joined with newlines.
 * `setup` runs first, as the page does; `skip` names why npm can't install
 * the block today, so the check stays useful until the package fixes it.
 */
const exceptions: Record<string, { setup: string[] } | { skip: string }> = {
  // The TypeScript SDK page installs mppx in an earlier step.
  "npm install accounts": { setup: ["npm install mppx"] },
  // Third-party packages whose mppx peer ranges conflict with the latest viem.
  "npm install @buildonspark/lightning-mpp-sdk": {
    skip: "@buildonspark/lightning-mpp-sdk peers on mppx ^0.3",
  },
  "npm install @redotpay/mpp mppx": {
    skip: "@redotpay/mpp peers on mppx ^0.6",
  },
  "npm install @stellar/mpp mppx @stellar/stellar-sdk": {
    skip: "@stellar/mpp peers on an old mppx",
  },
  "npm install mppx stripe @buildonspark/lightning-mpp-sdk viem": {
    skip: "@buildonspark/lightning-mpp-sdk peers on mppx ^0.3",
  },
  "npm install xrpl-mpp-sdk mppx xrpl": {
    skip: "xrpl-mpp-sdk peers on an old mppx",
  },
};

// Pages repeat the same install block; run each distinct one once.
const unique = new Map<string, NpmInstallBlock[]>();
for (const block of blocks) {
  const key = block.commands.join("\n");
  unique.set(key, [...(unique.get(key) ?? []), block]);
}

function run(command: string, cwd: string, env: Record<string, string>) {
  return new Promise<{ output: string; status: number | null }>((done) => {
    const child = spawn(command, {
      cwd,
      env: { ...process.env, ...env },
      shell: true,
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("close", (status) => done({ output, status }));
  });
}

async function check(commands: string[]): Promise<string | undefined> {
  const dir = mkdtempSync(join(tmpdir(), "mpp-npm-install-"));
  const env = {
    npm_config_audit: "false",
    npm_config_fund: "false",
    npm_config_prefix: join(dir, "global"),
    npm_config_update_notifier: "false",
  };
  try {
    const init = await run("npm init -y", dir, env);
    if (init.status !== 0) return init.output;
    const exception = exceptions[commands.join("\n")];
    const setup = exception && "setup" in exception ? exception.setup : [];
    for (const command of [...setup, ...commands]) {
      const { output, status } = await run(command, dir, env);
      if (status !== 0)
        return `\`${command}\` exited with ${status}\n${output}`;
    }
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}

const failures: string[] = [];
let skipped = 0;
const queue = [...unique.entries()];
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [key, where] = next;
      const commands = key.split("\n");
      const locations = where.map((b) => `${b.page}:${b.line}`).join(", ");
      const exception = exceptions[key];
      if (exception && "skip" in exception) {
        console.log(
          `skip ${commands.join(" && ")}  (${locations}): ${exception.skip}`,
        );
        skipped++;
        continue;
      }
      const error = await check(commands);
      console.log(
        `${error ? "FAIL" : "ok  "} ${commands.join(" && ")}  (${locations})`,
      );
      if (error) failures.push(`${locations}\n${error.trim()}`);
    }
  }),
);

if (failures.length > 0) {
  console.error(`\nnpm install checks failed:\n\n${failures.join("\n\n")}`);
  process.exit(1);
}
console.log(
  `\nAll ${unique.size - skipped} npm install blocks passed (${skipped} skipped).`,
);
