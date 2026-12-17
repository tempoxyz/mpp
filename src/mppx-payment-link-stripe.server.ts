import { Mppx, stripe } from "mppx/server";
import { realm } from "./mppx-realm.server";
import { mppxSecretKey } from "./mppx-secret.server";

export const stripeMppx = Mppx.create({
  methods: [
    stripe.spt({
      html: {
        createTokenUrl: "/api/demo/create-spt",
        publishableKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY!,
      },
      networkId: process.env.STRIPE_NETWORK_ID!,
      paymentMethodTypes: ["card"],
      secretKey: process.env.STRIPE_SECRET_KEY!,
    }),
  ],
  realm,
  secretKey: mppxSecretKey,
});
