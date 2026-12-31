import { Mppx, Store, tempo } from "mppx/server";
import { createClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { tempoModerato } from "viem/chains";
import { realm } from "./mppx-realm.server";
import { mppxSecretKey } from "./mppx-secret.server";

const account = privateKeyToAccount(
  (process.env.FEE_PAYER_PRIVATE_KEY ??
    "0x0000000000000000000000000000000000000000000000000000000000000001") as `0x${string}`,
);

const currency = import.meta.env.VITE_DEFAULT_CURRENCY;

export const mppx = Mppx.create({
  methods: [
    tempo({
      account,
      currencies: currency ? [currency] : undefined,
      feePayer: true,
      getClient() {
        return createClient({
          chain: tempoModerato,
          transport: http("https://rpc.moderato.tempo.xyz"),
        });
      },
      sse: true,
      // Testnet demo: keep replay state per instance, as before mppx required
      // an explicit store in production.
      store: Store.memory(),
      testnet: true,
    }),
  ],
  realm,
  secretKey: mppxSecretKey,
});
