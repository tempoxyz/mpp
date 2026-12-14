// Older deployments still set REALM to the previous docs hostname.
const configured = process.env.REALM?.trim();

/** Use the docs hostname for demo Challenges, not the payment proxy's realm. */
export const realm =
  !configured || configured === "mpp.sh" ? "mpp.dev" : configured;
