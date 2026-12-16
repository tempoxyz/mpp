import { createAssetClient } from "./r2-client.ts";

let client: ReturnType<typeof createAssetClient> | undefined;

/** Uploads a public logo using the workflow's bucket-scoped STS token. */
export async function putAsset(
  key: string,
  body: string | Uint8Array,
  contentType: string,
) {
  if (!/^logos\/[a-zA-Z0-9_.-]+$/.test(key))
    throw new Error("Only logo objects may be uploaded");
  client ??= createAssetClient();
  const response = await (await client).request(key, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
    },
    body: typeof body === "string" ? body : new Uint8Array(body).buffer,
  });
  if (!response.ok)
    throw new Error(`R2 upload failed: HTTP ${response.status}`);
  await response.body?.cancel();
}
