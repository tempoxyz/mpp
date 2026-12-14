/**
 * Triages service directory pull requests on a schedule:
 *
 * - Closes pull requests from forks that add a service after 7 days, pointing
 *   them to MPPScan.
 * - Merges pull requests whose author owns every entry they edit or remove
 *   (`owners` in `schemas/services.ts` on main), once CI Gate and Service
 *   checks pass on their head commit.
 *
 * It runs from main with write tokens, so it reads pull requests' files as
 * text (`diffServices`) and never imports or runs them.
 */
import { services } from "../schemas/services.ts";
import { diffServices, onlyListingFiles } from "./service-diff.ts";

const REGISTRY = "schemas/services.ts";
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const REQUIRED_CHECKS = ["CI Gate", "Service checks"];
const CLOSE_MESSAGE =
  "Closing this PR. The recommended way to list your service is through **[MPPScan](https://mppscan.com/register)**—it follows the standard [MPP discovery format](https://mpp.dev/protocol/discovery) and makes your service immediately discoverable by agents, no PR required.";

const repository = process.env.GITHUB_REPOSITORY;
const readToken = process.env.GITHUB_TOKEN;
const writeToken = process.env.WRITE_TOKEN;
if (!repository || !readToken || !writeToken)
  throw new Error(
    "GITHUB_REPOSITORY, GITHUB_TOKEN and WRITE_TOKEN are required",
  );

interface PullRequest {
  created_at: string;
  draft: boolean;
  head: { repo: { full_name: string } | null; sha: string };
  number: number;
  user: { id: number; login: string };
}

async function github<T>(
  path: string,
  options: {
    accept?: string;
    body?: object;
    method?: string;
    token?: string;
  } = {},
): Promise<T> {
  // DRY_RUN=1 reads pull requests but only logs the writes it would make.
  if (process.env.DRY_RUN === "1" && (options.method ?? "GET") !== "GET") {
    console.log(`  would ${options.method} ${path}`);
    return {} as T;
  }
  const response = await fetch(`https://api.github.com${path}`, {
    body: options.body ? JSON.stringify(options.body) : undefined,
    headers: {
      accept: options.accept ?? "application/vnd.github+json",
      authorization: `Bearer ${options.token ?? readToken}`,
      "x-github-api-version": "2022-11-28",
    },
    method: options.method ?? "GET",
  });
  if (!response.ok)
    throw new HttpError(
      `${options.method ?? "GET"} ${path}: HTTP ${response.status}`,
      response.status,
    );
  // Some writes, such as approving a workflow run, answer with no body.
  const text = await response.text();
  if (options.accept === "application/vnd.github.raw") return text as T;
  return (text ? JSON.parse(text) : {}) as T;
}

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Statuses that a pull request's own state causes (its head no longer has the
 * registry, or it conflicts with main): reported, not failures of the run.
 */
const PR_STATUSES = new Set([404, 405, 409]);

async function paginate<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const batch = await github<T[]>(
      `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`,
    );
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

const registryAt = (ref: string) =>
  github<string>(`/repos/${repository}/contents/${REGISTRY}?ref=${ref}`, {
    accept: "application/vnd.github.raw",
  });

const owners = new Map(
  services.map((service) => [
    service.id,
    (service.owners ?? []).map((owner) => owner.id),
  ]),
);

async function triage(pr: PullRequest): Promise<string> {
  // Every gate reads the captured head commit, never the live pull request,
  // so what gets checked is exactly what the merge (pinned to it) lands.
  const { files = [], merge_base_commit } = await github<{
    files?: { filename: string; status: string }[];
    merge_base_commit: { sha: string };
  }>(`/repos/${repository}/compare/main...${pr.head.sha}`);
  if (!files.some((file) => file.filename === REGISTRY))
    return "no service changes";
  const diff = diffServices(
    await registryAt(merge_base_commit.sha),
    await registryAt(pr.head.sha),
  );
  const fromFork = pr.head.repo?.full_name !== repository;

  if (diff.added.length > 0) {
    if (!fromFork || Date.now() - Date.parse(pr.created_at) < STALE_MS)
      return `adds ${diff.added.join(", ")}; waiting`;
    await github(`/repos/${repository}/issues/${pr.number}/comments`, {
      body: { body: CLOSE_MESSAGE },
      method: "POST",
      token: writeToken,
    });
    await github(`/repos/${repository}/pulls/${pr.number}`, {
      body: { state: "closed" },
      method: "PATCH",
      token: writeToken,
    });
    return "closed: adds a service and is older than 7 days";
  }

  const edited = [...diff.changed, ...diff.removed];
  const author = pr.user.id;
  if (diff.other || !onlyListingFiles(files, diff.removed))
    return "changes more than service entries";
  if (edited.length === 0) return "changes no service entry";
  if (diff.nonLiteral.some((id) => diff.changed.includes(id)))
    return "an edited entry holds more than literal data";
  const unowned = edited.filter((id) => !owners.get(id)?.includes(author));
  if (unowned.length > 0) return `author does not own ${unowned.join(", ")}`;

  // Fork pull requests wait for a maintainer to approve their CI runs.
  const { workflow_runs } = await github<{ workflow_runs: { id: number }[] }>(
    `/repos/${repository}/actions/runs?head_sha=${pr.head.sha}&status=action_required&per_page=100`,
  );
  for (const run of workflow_runs)
    await github(`/repos/${repository}/actions/runs/${run.id}/approve`, {
      method: "POST",
    });
  if (workflow_runs.length > 0)
    return `approved ${workflow_runs.length} CI runs`;

  const { check_runs } = await github<{
    check_runs: { conclusion: string | null; name: string }[];
  }>(`/repos/${repository}/commits/${pr.head.sha}/check-runs?per_page=100`);
  const pending = REQUIRED_CHECKS.filter(
    (name) =>
      !check_runs.some(
        (run) => run.name === name && run.conclusion === "success",
      ),
  );
  if (pending.length > 0)
    return `owner edit; waiting for ${pending.join(", ")}`;
  // Passing the head commit refuses a merge if the author pushed since.
  await github(`/repos/${repository}/pulls/${pr.number}/merge`, {
    body: { merge_method: "squash", sha: pr.head.sha },
    method: "PUT",
    token: writeToken,
  });
  return `merged owner edit of ${edited.join(", ")}`;
}

let failed = false;
for (const pr of await paginate<PullRequest>(
  `/repos/${repository}/pulls?state=open&base=main`,
)) {
  if (pr.draft) continue;
  try {
    const outcome = await triage(pr);
    if (outcome !== "no service changes")
      console.log(`#${pr.number}: ${outcome}`);
  } catch (error) {
    if (error instanceof HttpError && PR_STATUSES.has(error.status)) {
      console.log(`#${pr.number}: skipped: ${error.message}`);
      continue;
    }
    failed = true;
    console.error(
      `#${pr.number}: ${error instanceof Error ? error.message : error}`,
    );
  }
}
if (failed) process.exitCode = 1;
