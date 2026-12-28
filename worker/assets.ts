import * as Negotiation from "vocs/server/negotiation";

type Assets = { fetch(request: Request): Promise<Response> };

function fetchAt(assets: Assets, url: URL, pathname: string, method: string) {
  const target = new URL(url);
  target.pathname = pathname;
  return assets.fetch(new Request(target, { method }));
}

function withVary(response: Response, contentType?: string) {
  const headers = new Headers(response.headers);
  headers.append("Vary", Negotiation.vary);
  if (contentType) {
    headers.set("Content-Type", contentType);
    headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  }
  return new Response(response.body, { status: response.status, headers });
}

/** Plain-text exports (llms.txt and the llms-full files) are UTF-8; say so. */
function withTextCharset(response: Response) {
  const contentType = response.headers.get("Content-Type") ?? "";
  if (
    !/^text\/plain\s*(?:$|;)/i.test(contentType) ||
    /;\s*charset=/i.test(contentType)
  )
    return response;
  const headers = new Headers(response.headers);
  headers.set("Content-Type", "text/plain; charset=utf-8");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** Serves prerendered pages and their negotiated Markdown representations. */
export async function serveAsset(request: Request, assets: Assets) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method;
  const explicitMarkdown = pathname.endsWith(".md");
  const cleanPath = !pathname.split("/").at(-1)?.includes(".");
  if (explicitMarkdown) {
    // A file explicitly published at this URL (for example, SKILL.md) wins.
    const exact = await assets.fetch(request);
    if (exact.status !== 404) {
      const headers = new Headers(exact.headers);
      headers.set("Cache-Control", "public, max-age=0, must-revalidate");
      return new Response(exact.body, { status: exact.status, headers });
    }
    await exact.body?.cancel();
  }

  if ((explicitMarkdown || cleanPath) && !pathname.startsWith("/assets/")) {
    const wantsMarkdown = Negotiation.prefers({
      accept: request.headers.get("accept") ?? undefined,
      pathname,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    if (wantsMarkdown) {
      // An agent asking for the home page gets the index (llms.txt).
      const markdownPath =
        pathname === "/"
          ? "/llms.txt"
          : `/assets/md${explicitMarkdown ? pathname : Negotiation.path(pathname)}`;
      const markdown = await fetchAt(assets, url, markdownPath, method);
      if (markdown.ok)
        return withVary(markdown, "text/markdown; charset=utf-8");
      await markdown.body?.cancel();
    }
  }

  if (!explicitMarkdown) {
    const response = await assets.fetch(request);
    if (response.status !== 404)
      return cleanPath ? withVary(response) : withTextCharset(response);
    await response.body?.cancel();
  }

  const notFound = await fetchAt(assets, url, "/404", method);
  return withVary(
    new Response(notFound.body, { status: 404, headers: notFound.headers }),
  );
}
