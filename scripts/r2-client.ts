import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";

const account = "ba6ee3674b03f08481e57ff9992c601e";
const bucketUrl = `https://${account}.r2.cloudflarestorage.com/mpp-assets/`;

/** Builds an S3 client from the workflow's short-lived bucket-item token. */
export async function createAssetClient() {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (process.env.CLOUDFLARE_ACCOUNT_ID !== account || !token)
    throw new Error("The production asset-bucket credentials are required");
  const verified = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/tokens/verify`,
    { headers: { Authorization: `Bearer ${token}` }, redirect: "error" },
  );
  if (!verified.ok)
    throw new Error(`R2 token verification failed: HTTP ${verified.status}`);
  const result = (await verified.json()) as {
    result?: { id?: string; status?: string };
  };
  const id = result.result?.id;
  if (result.result?.status !== "active" || !id || !/^[a-f0-9]{32}$/.test(id))
    throw new Error("R2 token is not active");
  const client = new AwsClient({
    accessKeyId: id,
    secretAccessKey: createHash("sha256").update(token).digest("hex"),
    service: "s3",
    region: "auto",
  });
  return {
    async request(key: string, init: RequestInit = {}) {
      if (!/^(logos|fonts)\/[a-zA-Z0-9_.-]+$/.test(key))
        throw new Error("Invalid site asset key");
      // Newly issued R2 credentials can take a minute to propagate.
      for (let attempt = 0; ; attempt++) {
        const response = await client.fetch(`${bucketUrl}${key}`, {
          ...init,
          redirect: "error",
        });
        if (![401, 403].includes(response.status) || attempt === 29)
          return response;
        await response.body?.cancel();
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    },
  };
}
