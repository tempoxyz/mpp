import { copyFile, glob, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { build, loadEnv, type Plugin } from "vite";

const env = loadEnv("production", process.cwd(), "");
for (const [name, value] of Object.entries(env)) process.env[name] ??= value;
const { default: vocs } = await import("../vocs.config.ts");
const { config: vercel } = await import("../vercel.ts");
await mkdir("dist/cloudflare", { recursive: true });
await writeFile(
  "dist/cloudflare/routes.json",
  JSON.stringify({
    redirects: [
      ...vercel.redirects
        .filter((rule) => !rule.has)
        .map(({ source, destination, permanent }) => ({
          source,
          destination,
          status: permanent ? 308 : 307,
        })),
      ...(vocs.redirects ?? []),
    ],
    headers: vercel.headers,
    apiPatterns: await Array.fromAsync(
      glob("**/*.{ts,tsx}", { cwd: "src/pages/_api" }),
    ).then((files) =>
      files.map(
        (file) =>
          "/" +
          file
            .replace(/\.tsx?$/, "")
            .replace(/\[\.\.\.(\w+)\]/g, ":$1*")
            .replace(/\[(\w+)\]/g, ":$1"),
      ),
    ),
  }),
);
const require = createRequire(import.meta.url);
const wasm = require.resolve("@resvg/resvg-wasm/index_bg.wasm");
await copyFile(wasm, "dist/cloudflare/resvg.wasm");
const arraybuffer: Plugin = {
  name: "worker-arraybuffer",
  enforce: "pre",
  async resolveId(id, importer) {
    if (!id.endsWith("?arraybuffer")) return undefined;
    if (id.endsWith(".wasm?arraybuffer"))
      return { id: "./resvg.wasm", external: true };
    const resolved = await this.resolve(id.slice(0, -12), importer, {
      skipSelf: true,
    });
    if (!resolved) throw new Error(`Cannot resolve ${id}`);
    return `\0worker-arraybuffer:${resolved.id}`;
  },
  async load(id) {
    if (!id.startsWith("\0worker-arraybuffer:")) return undefined;
    const file = id.slice("\0worker-arraybuffer:".length);
    const bytes = await readFile(file);
    return `export default Uint8Array.from(atob(${JSON.stringify(bytes.toString("base64"))}), c => c.charCodeAt(0)).buffer;`;
  },
};
await build({
  configFile: false,
  environments: { ssr: { keepProcessEnv: true } },
  publicDir: false,
  plugins: [arraybuffer],
  define: { "import.meta.env.DEV": "false" },
  ssr: { target: "webworker", noExternal: true },
  build: {
    ssr: "worker/index.ts",
    outDir: "dist/cloudflare",
    emptyOutDir: false,
    minify: true,
    rolldownOptions: {
      external: (id) =>
        id.startsWith("node:") ||
        id.startsWith("cloudflare:") ||
        id === "./resvg.wasm",
      output: { entryFileNames: "worker.js" },
    },
  },
});
