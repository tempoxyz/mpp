import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createAssetClient } from "./r2-client.js";

interface Asset {
  pathname: string;
  url: string;
  size: number;
  sha256: string;
  contentType: string;
}

const sourceOrigin = "https://wgfdjv2jfqz2dlpx.public.blob.vercel-storage.com";

/** Verifies a manifest entry before any existing object can be accepted. */
export function verifyAsset(asset: Asset, body: Uint8Array) {
  if (
    body.byteLength !== asset.size ||
    createHash("sha256").update(body).digest("hex") !== asset.sha256
  )
    throw new Error(`Asset checksum mismatch: ${asset.pathname}`);
}

/** Copies the fixed public-asset manifest, preserving and verifying each byte. */
export async function seedAssets(assets: Asset[]) {
  const client = await createAssetClient();
  for (const asset of assets) {
    if (
      !/^(logos|fonts)\/[a-zA-Z0-9_.-]+$/.test(asset.pathname) ||
      new URL(asset.url).origin !== sourceOrigin ||
      new URL(asset.url).pathname !== `/${asset.pathname}` ||
      !/^[a-f0-9]{64}$/.test(asset.sha256)
    )
      throw new Error("Invalid asset manifest entry");
    const existing = await client.request(asset.pathname);
    if (existing.ok) {
      verifyAsset(asset, new Uint8Array(await existing.arrayBuffer()));
      continue;
    }
    if (existing.status !== 404)
      throw new Error(`R2 read failed: HTTP ${existing.status}`);
    await existing.body?.cancel();
    const source = await fetch(asset.url, { redirect: "error" });
    if (!source.ok)
      throw new Error(`Asset download failed: HTTP ${source.status}`);
    const body = await source.arrayBuffer();
    verifyAsset(asset, new Uint8Array(body));
    const uploaded = await client.request(asset.pathname, {
      method: "PUT",
      headers: {
        "Content-Type": asset.contentType,
        "Cache-Control": "public, max-age=3600",
      },
      body,
    });
    if (!uploaded.ok)
      throw new Error(`R2 upload failed: HTTP ${uploaded.status}`);
    await uploaded.body?.cancel();
    const saved = await client.request(asset.pathname);
    if (!saved.ok)
      throw new Error(`R2 verification failed: HTTP ${saved.status}`);
    verifyAsset(asset, new Uint8Array(await saved.arrayBuffer()));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const assets: Asset[] = JSON.parse(
    await readFile(
      new URL("./site-asset-manifest.json", import.meta.url),
      "utf8",
    ),
  );
  await seedAssets(assets);
  console.log(`Verified ${assets.length} objects in mpp-assets`);
}
