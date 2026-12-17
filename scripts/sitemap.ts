import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const URL_ENTRY = /\s*<url>[\s\S]*?<\/url>/g;
const LOC = /<loc>([^<]+)<\/loc>/;

function normalizeLocation(location: string): string {
  const url = new URL(location);
  url.hash = "";
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

export function pruneSitemapXml(sitemap: string): string {
  const seen = new Set<string>();

  return sitemap.replace(URL_ENTRY, (entry) => {
    const location = entry.match(LOC)?.[1];
    if (!location) return entry;

    const normalized = normalizeLocation(location);
    if (new URL(normalized).pathname === "/404" || seen.has(normalized)) {
      return "";
    }

    seen.add(normalized);
    return entry;
  });
}

export function assertSitemapXml(sitemap: string): void {
  const locations = Array.from(sitemap.matchAll(new RegExp(LOC, "g"))).map(
    (match) => normalizeLocation(match[1]),
  );
  const duplicates = locations.filter(
    (location, index) => locations.indexOf(location) !== index,
  );

  if (duplicates.length > 0) {
    throw new Error(`Duplicate sitemap locations: ${[...new Set(duplicates)]}`);
  }
  if (locations.some((location) => new URL(location).pathname === "/404")) {
    throw new Error("Sitemap must not contain /404");
  }
}

const URLSET_END = "</urlset>";

/** Adds routes Vocs can't see (such as API-served pages) to the sitemap. */
export function addSitemapLocations(
  sitemap: string,
  paths: readonly string[],
): string {
  const first = sitemap.match(LOC)?.[1];
  if (!first || !sitemap.includes(URLSET_END)) return sitemap;
  const origin = new URL(first).origin;
  const existing = new Set(
    Array.from(sitemap.matchAll(new RegExp(LOC, "g"))).map((match) =>
      normalizeLocation(match[1]),
    ),
  );
  const entries = paths
    .map((path) => normalizeLocation(`${origin}${path}`))
    .filter((location) => !existing.has(location))
    .map((location) => `  <url>\n    <loc>${location}</loc>\n  </url>\n`)
    .join("");
  return sitemap.replace(URLSET_END, `${entries}${URLSET_END}`);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/;

/**
 * Maps each file to the date of the last commit that touched it, from
 * `git log -z --format=%H%x00%cI%x00 --name-only` output. Files whose last
 * commit is a shallow-clone boundary are left out: a shallow clone shows every
 * file as changed in that commit, so its date says nothing about the file.
 */
export function lastModifiedDates(
  log: string,
  shallowCommits: ReadonlySet<string> = new Set(),
): Map<string, string | undefined> {
  const dates = new Map<string, string | undefined>();
  const parts = log.split("\0");
  let date: string | undefined;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index].replace(/^\n/, "");
    if (/^[0-9a-f]{40}$/.test(part) && ISO_DATE.test(parts[index + 1] ?? "")) {
      date = shallowCommits.has(part)
        ? undefined
        : parts[index + 1].split("T")[0];
      index++;
      continue;
    }
    if (part && !dates.has(part)) dates.set(part, date);
  }
  return dates;
}

/** Last commit date of every file under `directory`, keyed by repository-relative path. */
export function readLastModifiedDates(
  directory: string,
): Map<string, string | undefined> {
  try {
    const git = (args: string[]) =>
      execFileSync("git", args, {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
    const shallowFile = git(["rev-parse", "--git-path", "shallow"]).trim();
    const shallowCommits = new Set(
      existsSync(shallowFile)
        ? readFileSync(shallowFile, "utf8").split("\n").filter(Boolean)
        : [],
    );
    const log = git([
      "log",
      "-z",
      "--format=%H%x00%cI%x00",
      "--name-only",
      "--",
      directory,
    ]);
    return lastModifiedDates(log, shallowCommits);
  } catch {
    return new Map();
  }
}
