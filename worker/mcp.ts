type Assets = { fetch(request: Request): Promise<Response> };
type JsonRpcId = string | number | null;
type JsonRpcRequest = {
  jsonrpc?: unknown;
  id?: JsonRpcId;
  method?: unknown;
  params?: unknown;
};
type Page = { path: string; title: string; description: string };
type Section = {
  path: string;
  title: string;
  text: string;
  lower: string;
  titleLower: string;
  pathWords: string;
};

const MAX_BODY_BYTES = 32 * 1024;
const MAX_QUERY_LENGTH = 200;
const MAX_QUERY_TERMS = 8;
const MAX_BATCH_SIZE = 10;
const MAX_PATH_LENGTH = 300;
const MAX_SEARCH_RESULTS = 20;
const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const INSTRUCTIONS =
  "Read-only access to the MPP documentation at https://mpp.dev. Call search_docs to find pages, list_pages for the full index, and read_page for a page's Markdown.";

const TOOLS = [
  {
    name: "list_pages",
    description:
      "List all documentation pages with their titles, paths and descriptions.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "read_page",
    description: "Read a documentation page as Markdown by its path.",
    inputSchema: {
      type: "object",
      properties: {
        pagePath: {
          type: "string",
          description:
            'The page path, such as "/quickstart/server" or "/guides/one-time-payments"',
        },
      },
      required: ["pagePath"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "search_docs",
    description:
      "Search the documentation for pages that contain every word of a query.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query" },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true },
  },
];

const LOAD_TIMEOUT_MS = 10_000;

let sections: Section[] | undefined;
// Concurrent cold requests share one load. Every request, including the one
// that started it, waits at most LOAD_TIMEOUT_MS on its own timer; after that
// the load is dropped so the next request starts a fresh one.
let loading: { promise: Promise<Section[]>; started: number } | undefined;

function fetchAsset(assets: Assets, origin: string, pathname: string) {
  return assets.fetch(new Request(new URL(pathname, origin)));
}

let pages: Page[] | undefined;

async function listPages(assets: Assets, origin: string): Promise<Page[]> {
  if (pages) return pages;
  const response = await fetchAsset(assets, origin, "/llms.txt");
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Documentation index unavailable");
  }
  const result: Page[] = [];
  for (const match of (await response.text()).matchAll(
    /^- \[(.+?)\]\((\/[^)\s]*?)\.md\)(?::\s*(.*))?$/gm,
  )) {
    const path = match[2] === "/index" ? "/" : match[2];
    result.push({ path, title: match[1], description: match[3] ?? "" });
  }
  pages = result;
  return result;
}

/** Maps a page path to its Markdown export, or undefined if it isn't one. */
export function markdownPath(pagePath: string) {
  let path = pagePath.trim();
  if (path.length > MAX_PATH_LENGTH) return undefined;
  const url = /^https?:\/\/(?:www\.)?mpp\.dev(?=[/?#]|$)/.exec(path);
  if (url) path = path.slice(url[0].length);
  const end = path.search(/[?#]/);
  if (end !== -1) path = path.slice(0, end);
  path = path.replace(/\.mdx?$/, "");
  let start = 0;
  let stop = path.length;
  while (start < stop && path[start] === "/") start++;
  while (stop > start && path[stop - 1] === "/") stop--;
  path = `/${path.slice(start, stop)}`;
  if (path === "/" || path === "/index") return "/assets/md/index.md";
  const segments = path.slice(1).split("/");
  if (!segments.every((segment) => /^[\w-]+(?:\.[\w-]+)*$/.test(segment)))
    return undefined;
  return `/assets/md${path}.md`;
}

async function readPage(assets: Assets, origin: string, pagePath: string) {
  const path = markdownPath(pagePath);
  if (path) {
    const response = await fetchAsset(assets, origin, path);
    if (response.ok) return response.text();
    await response.body?.cancel();
  }
  return undefined;
}

const PRELUDE = /^\s*> \*\*Can't find what you're looking for\?\*\*.*\n/;

function startLoad(assets: Assets, origin: string) {
  const current = {
    started: Date.now(),
    promise: fetchSections(assets, origin).then(
      (result) => {
        sections = result;
        return result;
      },
      (error) => {
        if (loading === current) loading = undefined;
        throw error;
      },
    ),
  };
  loading = current;
  return current;
}

async function loadSections(
  assets: Assets,
  origin: string,
): Promise<Section[]> {
  if (sections) return sections;
  let shared = loading;
  if (!shared || Date.now() - shared.started >= LOAD_TIMEOUT_MS)
    shared = startLoad(assets, origin);
  const remaining = LOAD_TIMEOUT_MS - (Date.now() - shared.started);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<undefined>((resolve) => {
    timer = setTimeout(resolve, remaining, undefined);
  });
  const result = await Promise.race([shared.promise, timedOut]).finally(() =>
    clearTimeout(timer),
  );
  if (result) return result;
  if (loading === shared) loading = undefined;
  throw new Error("Documentation export timed out");
}

async function fetchSections(assets: Assets, origin: string) {
  const response = await fetchAsset(assets, origin, "/llms-full.txt");
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Documentation export unavailable");
  }
  const parts = (await response.text()).split(/^<!-- Source: (\S+) -->$/m);
  const result: Section[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    // Drop the "Can't find what you're looking for?" note Vocs adds to every
    // page, so it doesn't match queries or show up as a snippet.
    const text = (parts[i + 1] ?? "").replace(PRELUDE, "");
    const title =
      /^# (.+)$/m.exec(text)?.[1]?.replace(/\s*\\\[.*$/, "") ?? parts[i];
    result.push({
      path: parts[i],
      title,
      text,
      lower: text.toLowerCase(),
      titleLower: title.toLowerCase(),
      pathWords: parts[i].toLowerCase().replace(/[-/]/g, " "),
    });
  }
  return result;
}

/** Counts occurrences of needle in haystack, stopping at max. */
function count(haystack: string, needle: string, max: number) {
  let n = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1 && n < max) {
    n++;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return n;
}

async function searchDocs(assets: Assets, origin: string, query: string) {
  const terms = [
    ...new Set(query.toLowerCase().split(/\s+/).filter(Boolean)),
  ].slice(0, MAX_QUERY_TERMS);
  if (terms.length === 0) return [];
  const phrase = terms.join(" ");
  const results = [];
  for (const section of await loadSections(assets, origin)) {
    const { lower, titleLower: title, pathWords: path } = section;
    if (!terms.every((term) => lower.includes(term))) continue;
    // Matches in the title or path outweigh body counts, which are capped so
    // long pages that repeat a common word don't crowd out the right page.
    let score = count(lower, phrase, 10) * 5;
    if (title.includes(phrase) || path.includes(phrase)) score += 100;
    for (const term of terms) {
      score += count(lower, term, 20);
      if (title.includes(term)) score += 30;
      if (path.includes(term)) score += 30;
    }
    results.push({ section, score });
  }
  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SEARCH_RESULTS)
    .map(({ section }) => ({
      path: section.path,
      title: section.title,
      snippet: snippet(section, phrase, terms[0]),
    }));
}

/** Returns the first line containing the phrase, else the first term. */
function snippet(section: Section, phrase: string, term: string) {
  let index = section.lower.indexOf(phrase);
  if (index === -1) index = section.lower.indexOf(term);
  if (index === -1) return "";
  // Lowercasing keeps line breaks, so the line number maps back to the text.
  const lineNumber = count(section.lower.slice(0, index), "\n", Infinity);
  return (section.text.split("\n")[lineNumber] ?? "").trim().slice(0, 200);
}

function text(value: unknown, isError = false) {
  return {
    content: [
      {
        type: "text",
        text:
          typeof value === "string" ? value : JSON.stringify(value, null, 2),
      },
    ],
    ...(isError ? { isError } : {}),
  };
}

async function callTool(
  assets: Assets,
  origin: string,
  name: unknown,
  args: Record<string, unknown>,
) {
  if (name === "list_pages") return text(await listPages(assets, origin));
  if (name === "read_page") {
    if (typeof args.pagePath !== "string")
      throw new RpcError(-32602, "pagePath must be a string");
    const page = await readPage(assets, origin, args.pagePath);
    return page === undefined
      ? text(`Page not found: ${args.pagePath}`, true)
      : text(page);
  }
  if (name === "search_docs") {
    if (typeof args.query !== "string" || args.query.length > MAX_QUERY_LENGTH)
      throw new RpcError(
        -32602,
        `query must be a string of at most ${MAX_QUERY_LENGTH} characters`,
      );
    return text(await searchDocs(assets, origin, args.query));
  }
  throw new RpcError(-32602, `Unknown tool: ${String(name)}`);
}

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

async function handleMessage(
  message: JsonRpcRequest,
  assets: Assets,
  origin: string,
) {
  const params =
    message.params && typeof message.params === "object"
      ? (message.params as Record<string, unknown>)
      : {};
  switch (message.method) {
    case "initialize": {
      const requested = params.protocolVersion;
      return {
        protocolVersion:
          typeof requested === "string" && PROTOCOL_VERSIONS.includes(requested)
            ? requested
            : PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "mpp-docs", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return { tools: TOOLS };
    case "tools/call": {
      const args =
        params.arguments && typeof params.arguments === "object"
          ? (params.arguments as Record<string, unknown>)
          : {};
      return callTool(assets, origin, params.name, args);
    }
    case "resources/list":
      return { resources: [] };
    case "resources/templates/list":
      return { resourceTemplates: [] };
    case "prompts/list":
      return { prompts: [] };
    default:
      throw new RpcError(-32601, `Method not found: ${String(message.method)}`);
  }
}

async function respond(
  message: unknown,
  assets: Assets,
  origin: string,
): Promise<object | undefined> {
  if (!message || typeof message !== "object" || Array.isArray(message))
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request" },
    };
  const request = message as JsonRpcRequest;
  // Notifications and client responses get no reply.
  if (!("id" in request) || typeof request.method !== "string")
    return undefined;
  const id = request.id ?? null;
  try {
    return {
      jsonrpc: "2.0",
      id,
      result: await handleMessage(request, assets, origin),
    };
  } catch (error) {
    if (error instanceof RpcError)
      return {
        jsonrpc: "2.0",
        id,
        error: { code: error.code, message: error.message },
      };
    console.error("[mcp] request failed", error);
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: "Internal error" },
    };
  }
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
};

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { ...corsHeaders, "Cache-Control": "no-store" },
  });
}

/**
 * Serves the documentation MCP server at /api/mcp as stateless Streamable
 * HTTP with JSON responses. Vocs's own handler reads page sources from disk
 * and keeps sessions in memory, neither of which works in the Worker, so this
 * answers from the built Markdown export instead.
 */
export async function handleMcp(request: Request, assets: Assets) {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST")
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { ...corsHeaders, Allow: "POST, OPTIONS" },
    });
  const body = await readBody(request);
  if (body === undefined)
    return new Response("MCP request body too large", { status: 413 });
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
      400,
    );
  }
  const origin = new URL(request.url).origin;
  // MCP 2025-03-26 and earlier allow JSON-RPC batches. They're capped and run
  // one message at a time so a batch can't fan out work.
  if (Array.isArray(parsed)) {
    if (parsed.length === 0 || parsed.length > MAX_BATCH_SIZE)
      return json(
        {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32600,
            message: `Batches must contain 1 to ${MAX_BATCH_SIZE} messages`,
          },
        },
        400,
      );
    const replies = [];
    for (const item of parsed) {
      const reply = await respond(item, assets, origin);
      if (reply) replies.push(reply);
    }
    return replies.length
      ? json(replies)
      : new Response(null, { status: 202, headers: corsHeaders });
  }
  const reply = await respond(parsed, assets, origin);
  return reply
    ? json(reply)
    : new Response(null, { status: 202, headers: corsHeaders });
}
