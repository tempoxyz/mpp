const ASSETS_ORIGIN = process.env.MPP_ASSETS_ORIGIN ?? "https://assets.mpp.dev";

/** Returns logo rendering hints from the public asset bucket. */
export async function GET() {
  try {
    const res = await fetch(`${ASSETS_ORIGIN}/logos/_manifest.json`);
    if (res.ok) {
      return Response.json(await res.json(), {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate",
        },
      });
    }
  } catch (e) {
    console.error("[icon-manifest] error:", e);
  }
  return Response.json({ transparent: [], lightBg: [] });
}
