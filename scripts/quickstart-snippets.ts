/**
 * Complete quickstart programs for the Rust, Python and Go SDKs.
 *
 * The files live in `src/snippets/quickstart/` and pages pull them in with
 * `// [!include ~/snippets/quickstart/<source>]`. `pnpm check:snippets`
 * installs each program's documented dependencies from the public registries
 * and compiles or type-checks it; `quickstart-snippets.test.ts` keeps the
 * pages, the files and the documented install commands in sync.
 */

export type QuickstartSnippet = {
  /** Commands that add the published packages, exactly as the pages show them. */
  install: readonly string[];
  language: "go" | "python" | "rust";
  /** Pages that include the file and show the install commands. */
  pages: readonly string[];
  role: "client" | "server";
  /** Path relative to `src/snippets/quickstart/`. */
  source: string;
};

export const snippetsDir = "src/snippets/quickstart";

export const quickstartSnippets: readonly QuickstartSnippet[] = [
  {
    install: [
      "cargo add mpp --features tempo,server,axum",
      "cargo add axum serde_json",
      "cargo add tokio --features full",
    ],
    language: "rust",
    pages: ["src/pages/quickstart/server.mdx", "src/pages/sdk/rust/index.mdx"],
    role: "server",
    source: "rust/server.rs",
  },
  {
    install: [
      "cargo add mpp --features tempo,client",
      "cargo add reqwest",
      "cargo add tokio --features full",
    ],
    language: "rust",
    pages: ["src/pages/quickstart/client.mdx", "src/pages/sdk/rust/index.mdx"],
    role: "client",
    source: "rust/client.rs",
  },
  {
    install: ['pip install "pympp[tempo,fastapi]" uvicorn'],
    language: "python",
    pages: [
      "src/pages/quickstart/server.mdx",
      "src/pages/sdk/python/index.mdx",
    ],
    role: "server",
    source: "python/server.py",
  },
  {
    install: ['pip install "pympp[tempo]"'],
    language: "python",
    pages: [
      "src/pages/quickstart/client.mdx",
      "src/pages/sdk/python/index.mdx",
    ],
    role: "client",
    source: "python/client.py",
  },
  {
    install: ["go get github.com/tempoxyz/mpp-go/pkg/tempo/server"],
    language: "go",
    pages: ["src/pages/quickstart/server.mdx", "src/pages/sdk/go/index.mdx"],
    role: "server",
    source: "go/server.go",
  },
  {
    install: ["go get github.com/tempoxyz/mpp-go/pkg/tempo/client"],
    language: "go",
    pages: ["src/pages/quickstart/client.mdx", "src/pages/sdk/go/index.mdx"],
    role: "client",
    source: "go/client.go",
  },
];

/** The marker a page uses to include a snippet. */
export function includeMarker(snippet: QuickstartSnippet): string {
  return `// [!include ~/snippets/quickstart/${snippet.source}]`;
}
