/**
 * Probes the service entries a pull request adds or edits, and fails when a
 * listed link or endpoint is confirmed unavailable.
 *
 * Usage: node scripts/service-health/changed.ts <base services.ts>
 */
import { appendFileSync, readFileSync } from "node:fs";
import { services } from "../../schemas/services.ts";
import { diffServices } from "../service-diff.ts";
import { checkServices } from "./check.ts";
import { checkMpp, checkUrls } from "./checks.ts";
import { renderReport } from "./report.ts";

const [basePath] = process.argv.slice(2);
if (!basePath)
  throw new Error(
    "Usage: node scripts/service-health/changed.ts <base services.ts>",
  );
const diff = diffServices(
  readFileSync(basePath, "utf8"),
  readFileSync(new URL("../../schemas/services.ts", import.meta.url), "utf8"),
  // Owners don't change what a listing serves.
  ["owners"],
);
const ids = new Set([...diff.added, ...diff.changed]);
if (ids.size === 0) {
  console.log("No added or edited services to check.");
} else {
  const results = await checkServices(
    services.filter((service) => ids.has(service.id)),
    [checkUrls, checkMpp],
  );
  const runUrl = process.env.GITHUB_RUN_ID
    ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : "Local run";
  const body = renderReport(results, new Date().toISOString(), runUrl);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  console.log(body);
  if (results.some((result) => result.outcome === "fail")) process.exitCode = 1;
}
