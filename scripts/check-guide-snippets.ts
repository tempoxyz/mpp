/**
 * Runs each guide's finished server and client (src/snippets/guides, or the
 * baseline file a guide leaves unchanged) against Tempo testnet: starts the
 * server, pays its paid route with the client from a new faucet-funded
 * wallet, and checks the client's output.
 *
 * Needs network access. Pass guide names to run a subset:
 * `pnpm check:guides split-payments usage-based`.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createClient, http } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { tempoModerato } from "viem/chains";
import { Actions } from "viem/tempo";
import {
  baselineDir,
  baselineGuides,
  guideSnippetsDir,
  type ProgramFile,
  root,
} from "./guide-snippets.ts";

type Account = "address" | "funded key" | "key" | "secret";

export type GuideRun = {
  /** Arguments passed to the client. */
  clientArgs?: string[];
  /** Extra environment variables, generated per run. */
  env?: Record<string, Account | string>;
  /** Output the client must print. */
  expect: RegExp;
  /** Why the guide can't run unattended. */
  skip?: string;
};

const PAID = /^200 /m;

export const guideRuns: Record<string, GuideRun> = {
  "accept-card-payments": {
    expect: PAID,
    skip: "needs Stripe test keys and a Stripe network profile",
  },
  "managing-agent-spend": { env: { MPP_MAX_AMOUNT: "0.1" }, expect: PAID },
  "monetize-mcp-server": {
    expect: PAID,
    skip: "its program is an MCP stdio server; this runner only runs HTTP guides",
  },
  "multiple-payment-methods": {
    env: {
      STRIPE_NETWORK_ID: "profile_test",
      STRIPE_SECRET_KEY: "sk_test_placeholder",
    },
    expect: PAID,
  },
  "one-time-payments": {
    clientArgs: ["http://localhost:3000/photo"],
    expect: PAID,
  },
  "pay-for-sessions": {
    env: { MPP_RECIPIENT_KEY: "funded key" },
    expect: /^200 [^\n]*\nspent 10000$/m,
  },
  "payer-identity": { expect: PAID },
  "payment-links": { expect: PAID },
  "private-payments": { expect: PAID, skip: "needs a Tempo Zone" },
  "proxy-existing-service": {
    clientArgs: [
      "http://localhost:3000/weather/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m",
    ],
    expect: PAID,
  },
  "split-payments": { env: { PLATFORM: "address" }, expect: PAID },
  "subscription-payments": {
    clientArgs: ["http://localhost:3000/pro"],
    env: { MPP_FEE_PAYER_KEY: "funded key" },
    expect: PAID,
  },
  "usage-based": {
    env: { MPP_RECIPIENT_KEY: "funded key" },
    expect: PAID,
  },
  "use-mpp-with-x402": { env: { X402_RECIPIENT: "address" }, expect: PAID },
  "webmcp-payments": {
    clientArgs: ["http://localhost:3000/api/analyze?topic=payments"],
    expect: PAID,
  },
};

const client = createClient({ chain: tempoModerato, transport: http() });

async function fundedKey() {
  const key = generatePrivateKey();
  await Actions.faucet.fundSync(client, {
    account: privateKeyToAccount(key).address,
  });
  return key;
}

async function value(kind: Account | string) {
  if (kind === "address")
    return privateKeyToAccount(generatePrivateKey()).address;
  if (kind === "key") return generatePrivateKey();
  if (kind === "funded key") return fundedKey();
  if (kind === "secret") return randomBytes(32).toString("hex");
  return kind;
}

function program(guide: string, file: ProgramFile) {
  const own = join(guideSnippetsDir, guide, file);
  return existsSync(own) ? own : join(baselineDir, file);
}

function start(file: string, env: Record<string, string>, args: string[] = []) {
  const child = spawn(process.execPath, ["--import", "tsx", file, ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  return { child, output: () => output };
}

async function waitFor(check: () => boolean, ms: number, what: string) {
  const deadline = Date.now() + ms;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

function exited(child: ChildProcess) {
  return new Promise<number | null>((resolve) =>
    child.exitCode === null
      ? child.on("exit", resolve)
      : resolve(child.exitCode),
  );
}

async function runGuide(guide: string, run: GuideRun) {
  const env: Record<string, string> = {
    MPP_PRIVATE_KEY: await fundedKey(),
    MPP_RECIPIENT: privateKeyToAccount(generatePrivateKey()).address,
    MPP_SECRET_KEY: randomBytes(32).toString("hex"),
  };
  for (const [name, kind] of Object.entries(run.env ?? {}))
    env[name] = await value(kind);
  // A guide that settles channels as the recipient needs the recipient's key.
  if (env.MPP_RECIPIENT_KEY)
    env.MPP_RECIPIENT = privateKeyToAccount(
      env.MPP_RECIPIENT_KEY as `0x${string}`,
    ).address;

  const server = start(program(guide, "server.ts"), env);
  try {
    await waitFor(
      () => /Listening/.test(server.output()) || server.child.exitCode !== null,
      30_000,
      "the server to listen",
    );
    if (server.child.exitCode !== null)
      throw new Error(`server exited:\n${server.output()}`);
    const payer = start(program(guide, "client.ts"), env, run.clientArgs);
    const code = await Promise.race([
      exited(payer.child),
      new Promise<"timeout">((resolve) =>
        setTimeout(() => resolve("timeout"), 120_000),
      ),
    ]);
    if (code === "timeout") payer.child.kill();
    if (!run.expect.test(payer.output()))
      throw new Error(
        `client printed:\n${payer.output()}\nserver printed:\n${server.output()}`,
      );
    return payer.output().trim().split("\n").at(-1);
  } finally {
    server.child.kill();
    await exited(server.child);
  }
}

const requested = process.argv.slice(2);
const guides = requested.length ? requested : baselineGuides();
let failed = 0;
for (const guide of guides) {
  const run = guideRuns[guide];
  if (!run) {
    console.error(
      `✗ ${guide}: add it to guideRuns in scripts/check-guide-snippets.ts`,
    );
    failed++;
    continue;
  }
  if (run.skip) {
    console.log(`- ${guide}: skipped (${run.skip})`);
    continue;
  }
  try {
    console.log(`✓ ${guide}: ${await runGuide(guide, run)}`);
  } catch (error) {
    console.error(`✗ ${guide}: ${(error as Error).message}`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
