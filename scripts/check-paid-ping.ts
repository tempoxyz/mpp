/**
 * Pays the testnet demo endpoint end to end: a fresh key, funded from the
 * Tempo Moderato faucet, pays `/api/ping/paid` and must get a 200 with a
 * Payment-Receipt. Exits 1 otherwise.
 *
 *   node scripts/check-paid-ping.ts [url]
 *
 * Defaults to https://mpp.dev/api/ping/paid (`PAID_PING_URL` overrides it).
 */
import { Mppx, tempo } from "mppx/client";
import { createClient, http } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { waitForTransactionReceipt } from "viem/actions";
import { tempoModerato } from "viem/chains";
import { Actions } from "viem/tempo";

const url =
  process.argv[2] ??
  process.env.PAID_PING_URL ??
  "https://mpp.dev/api/ping/paid";

const account = privateKeyToAccount(generatePrivateKey());
const client = createClient({
  chain: tempoModerato,
  transport: http("https://rpc.moderato.tempo.xyz"),
});

const hashes = await Actions.faucet.fund(client, { account: account.address });
await Promise.all(
  hashes.map((hash) => waitForTransactionReceipt(client, { hash })),
);

const { fetch } = Mppx.create({
  polyfill: false,
  methods: [tempo({ account, getClient: () => client })],
});

const started = Date.now();
const response = await fetch(url);
const title = await response
  .json()
  .then((problem: { title?: unknown }) =>
    typeof problem.title === "string" ? problem.title : undefined,
  )
  .catch(() => undefined);
const receipt = response.headers.get("payment-receipt");
const ms = Date.now() - started;

if (response.status !== 200 || !receipt) {
  console.error(
    `FAIL ${url}: HTTP ${response.status} in ${ms} ms, receipt ${receipt ? "present" : "missing"}${title ? `, ${title}` : ""}`,
  );
  process.exit(1);
}
console.log(`OK ${url}: HTTP 200 in ${ms} ms, paid from ${account.address}`);
