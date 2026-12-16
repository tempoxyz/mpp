const BUCKET = "mpp-assets";

/** Uploads a public site asset using the workflow's bucket-scoped STS token. */
export async function putAsset(
  key: string,
  body: string | Uint8Array,
  contentType: string,
) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token)
    throw new Error(
      "CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required",
    );
  if (!/^logos\/[a-zA-Z0-9_.-]+$/.test(key))
    throw new Error("Only logo objects may be uploaded");
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/r2/buckets/${BUCKET}/objects/${key}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
      body: typeof body === "string" ? body : new Uint8Array(body).buffer,
    },
  );
  if (!response.ok)
    throw new Error(`R2 upload failed: HTTP ${response.status}`);
  await response.body?.cancel();
}
