type SidebarItem = {
  items?: readonly SidebarItem[] | undefined;
  link?: string | undefined;
  text?: string | undefined;
};

type SidebarConfig =
  | readonly SidebarItem[]
  | Record<string, readonly SidebarItem[] | { items: readonly SidebarItem[] }>
  | undefined;

type Frontmatter = Record<string, unknown> | undefined;

export type Crumb = { name: string; path: string };

const SITE_NAME = "MPP";
const DEFAULT_SITE_URL = "https://mpp.dev";

function sidebarItemsFor(
  sidebar: SidebarConfig,
  path: string,
): readonly SidebarItem[] {
  if (!sidebar) return [];
  if (Array.isArray(sidebar)) return sidebar;
  const key = Object.keys(sidebar)
    .filter(
      (key) => path === key || path.startsWith(key === "/" ? "/" : `${key}/`),
    )
    .sort((a, b) => b.length - a.length)[0];
  if (!key) return [];
  const section = (sidebar as Record<string, unknown>)[key] as
    | readonly SidebarItem[]
    | { items: readonly SidebarItem[] };
  return Array.isArray(section)
    ? section
    : (section as { items: readonly SidebarItem[] }).items;
}

/**
 * Crumb for a sidebar group above the page: its own link, or, for a group
 * without one, the child page that the current path sits under (such as
 * "TypeScript" for /sdk/typescript/...).
 */
function groupCrumb(item: SidebarItem, path: string): Crumb | undefined {
  if (!item.text) return undefined;
  if (item.link)
    return item.link === path
      ? undefined
      : { name: item.text, path: item.link };
  const index = item.items?.find(
    (child) => child.link && !child.items && path.startsWith(`${child.link}/`),
  );
  return index?.link ? { name: item.text, path: index.link } : undefined;
}

/** Sidebar names like ".create" are relative to their group ("Mppx"). */
function pageName(text: string, group: string | undefined): string {
  return text.startsWith(".") && group ? `${group}${text}` : text;
}

function findTrail(
  items: readonly SidebarItem[],
  path: string,
  ancestors: Crumb[],
  group?: string,
): Crumb[] | undefined {
  for (const item of items) {
    if (item.link === path && item.text)
      return [...ancestors, { name: pageName(item.text, group), path }];
    if (item.items) {
      const crumb = groupCrumb(item, path);
      const trail = findTrail(
        item.items,
        path,
        crumb ? [...ancestors, crumb] : ancestors,
        item.text,
      );
      if (trail) return trail;
    }
  }
  return undefined;
}

/** Breadcrumb trail for a docs page, following the linked sidebar items above it. */
export function breadcrumbTrail(
  sidebar: SidebarConfig,
  path: string,
): Crumb[] | undefined {
  if (path === "/") return undefined;
  const trail = findTrail(sidebarItemsFor(sidebar, path), path, []);
  if (!trail) return undefined;
  const root: Crumb[] =
    path.startsWith("/sdk/") && trail[0]?.path !== "/sdk"
      ? [
          { name: "Home", path: "/" },
          { name: "SDKs", path: "/sdk" },
        ]
      : [{ name: "Home", path: "/" }];
  return [...root, ...trail];
}

export function breadcrumbList(trail: readonly Crumb[], siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      item: absoluteUrl(siteUrl, crumb.path),
      name: crumb.name,
      position: index + 1,
    })),
  };
}

export function blogPosting(
  path: string,
  frontmatter: Frontmatter,
  siteUrl: string | undefined,
) {
  siteUrl ||= DEFAULT_SITE_URL;
  const publishedAt = frontmatter?.publishedAt;
  const title = frontmatter?.title;
  if (typeof publishedAt !== "string" || typeof title !== "string")
    return undefined;
  const description = frontmatter?.description;
  const url = absoluteUrl(siteUrl, path);
  const publisher = {
    "@type": "Organization",
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(siteUrl, "/marketing/mpp-logo.svg"),
    },
    name: SITE_NAME,
    url: absoluteUrl(siteUrl, "/"),
  };
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    author: publisher,
    datePublished: publishedAt,
    ...(typeof description === "string" ? { description } : {}),
    headline: title,
    mainEntityOfPage: { "@id": url, "@type": "WebPage" },
    publisher,
    url,
  };
}

/** BreadcrumbList for a docs page in the sidebar, or nothing for other pages. */
export function breadcrumbData(
  sidebar: SidebarConfig,
  path: string,
  siteUrl: string | undefined,
) {
  if (path.startsWith("/blog")) return undefined;
  const trail = breadcrumbTrail(sidebar, path);
  return trail ? breadcrumbList(trail, siteUrl || DEFAULT_SITE_URL) : undefined;
}

function absoluteUrl(siteUrl: string, path: string): string {
  return new URL(path, `${siteUrl.replace(/\/$/, "")}/`).toString();
}
