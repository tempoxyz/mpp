import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { services } from "../schemas/services.ts";
import { serviceIconUrl, withLogos } from "../src/data/registry";
import { LOGO_SIZE, listingIcon, rasterize } from "./build-logos";

describe("rasterize", () => {
  test("fits a wide SVG into a transparent square WebP", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100"><rect width="400" height="100" fill="#f00"/></svg>',
    );
    const webp = await rasterize(svg);
    const meta = await sharp(webp).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(LOGO_SIZE);
    expect(meta.height).toBe(LOGO_SIZE);
    expect(meta.hasAlpha).toBe(true);
    expect(webp.length).toBeLessThan(4096);
  });

  test("shrinks a large PNG", async () => {
    const png = await sharp({
      create: {
        background: { b: 200, g: 100, r: 20 },
        channels: 3,
        height: 1024,
        width: 1024,
      },
    })
      .png()
      .toBuffer();
    const webp = await rasterize(png);
    expect((await sharp(webp).metadata()).width).toBe(LOGO_SIZE);
    expect(webp.length).toBeLessThan(png.length);
  });
});

describe("service logos", () => {
  test("serviceIconUrl prefers the static logo", () => {
    expect(
      serviceIconUrl({ id: "openai", logo: "/services/logos/openai.abc.webp" }),
    ).toBe("/services/logos/openai.abc.webp");
    expect(serviceIconUrl({ id: "openai" })).toBe("/api/icon?id=openai");
  });

  test("withLogos fills in missing logos only", () => {
    const services = [
      { id: "a" },
      { id: "b", logo: "/kept.webp" },
      { id: "c" },
    ];
    expect(
      withLogos(services, { a: "/a.webp", b: "/b.webp" }).map((s) => s.logo),
    ).toEqual(["/a.webp", "/kept.webp", undefined]);
  });
});

describe("listing icons", () => {
  const directory = join(import.meta.dirname, "../schemas/icons");
  const names = new Set(services.map(({ id }) => `${id}.png`));

  test("each icon matches a listing and renders as a directory logo", async () => {
    for (const name of readdirSync(directory)) {
      if (name === ".gitkeep") continue;
      expect(
        names.has(name),
        `No matching listing for schemas/icons/${name}. Use <service-id>.png or delete the icon when removing a listing.`,
      ).toBe(true);
      const source = await listingIcon(join(directory, name));
      await rasterize(source);
    }
  });

  test("checks the image contents, dimensions and file size", async () => {
    const dir = mkdtempSync(join(tmpdir(), "listing-icon-"));
    const path = join(dir, "test.png");
    try {
      const image = (width: number, height: number) =>
        sharp({
          create: { background: "red", channels: 3, height, width },
        });
      for (const size of [LOGO_SIZE, 1024]) {
        const png = await image(size, size).png().toBuffer();
        writeFileSync(path, png);
        expect(await listingIcon(path)).toEqual(png);
      }
      const png = await image(128, 128).png().toBuffer();
      const text = Buffer.concat([
        Buffer.from("note\0\0"),
        deflateSync("example"),
      ]);
      const chunk = Buffer.alloc(12 + text.length);
      chunk.writeUInt32BE(text.length);
      chunk.write("zTXt", 4);
      text.copy(chunk, 8);
      chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
      // Insert after the fixed-size IHDR chunk.
      writeFileSync(
        path,
        Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]),
      );
      expect(await listingIcon(path)).toEqual(png);
      for (const invalid of [
        png.subarray(0, -1),
        png.subarray(0, 25),
        await image(95, 95).png().toBuffer(),
        await image(128, 256).png().toBuffer(),
        await image(1025, 1025).png().toBuffer(),
        await image(128, 128).jpeg().toBuffer(),
        Buffer.alloc(256 * 1024 + 1),
      ]) {
        writeFileSync(path, invalid);
        await expect(listingIcon(path)).rejects.toThrow();
      }
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
