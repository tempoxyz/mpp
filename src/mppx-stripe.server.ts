import { Mppx, stripe } from "mppx/server";
import { realm } from "./mppx-realm.server";
import { mppxSecretKey } from "./mppx-secret.server";

export const stripeMppx = Mppx.create({
  methods: [
    stripe.spt({
      networkId: process.env.STRIPE_NETWORK_ID!,
      paymentMethodTypes: ["card"],
      secretKey: process.env.STRIPE_SECRET_KEY!,
    }),
  ],
  realm,
  secretKey: mppxSecretKey,
});
