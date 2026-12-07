"use client";

import type { ReactNode } from "react";
import { MdxPageContext, useConfig } from "vocs";
import { formatBlogDate, formatBlogPostDate } from "../lib/blog.js";
import { blogPosting } from "../lib/structured-data.js";
import { StructuredData } from "./StructuredData.js";

export function BlogPostLayout({ children }: { children: ReactNode }) {
  const { frontmatter } = MdxPageContext.use();
  const { baseUrl } = useConfig();

  // Vocs applies a directory wrapper to its index too. The index owns its
  // wider layout; only individual posts receive the shared article chrome.
  if (frontmatter?.filePath === "blog/index.mdx") return children;

  const publishedAt = frontmatter?.publishedAt;
  if (typeof publishedAt !== "string")
    throw new TypeError("Blog posts require publishedAt frontmatter.");
  const path = `/${String(frontmatter?.filePath ?? "").replace(/\.mdx?$/, "")}`;
  const post = blogPosting(path, frontmatter, baseUrl);

  return (
    <div className="blog-narrow">
      {post && <StructuredData data={post} />}
      <a href="/blog" className="blog-back">
        <span className="blog-back-label">Blog</span>
      </a>
      <p className="blog-date">
        <time dateTime={publishedAt}>
          {formatBlogPostDate(formatBlogDate(publishedAt))}
        </time>
      </p>
      {children}
    </div>
  );
}
