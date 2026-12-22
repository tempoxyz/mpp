/**
 * Probes the service entries a pull request adds or edits, and fails when a
 * listed link or endpoint is confirmed unavailable.
 *
 * Usage: node scripts/service-health/changed.ts <base services.ts>
 */
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type ServiceDef, services } from "../../schemas/services.ts";
import { changedServices, checkServices } from "./check.ts";
import { checkMpp, checkUrls } from "./checks.ts";
import { renderReport } from "./report.ts";

const [basePath] = process.argv.slice(2);
if (!basePath)
  throw new Error(
    "Usage: node scripts/service-health/changed.ts <base services.ts>",
  );
const base = (await import(pathToFileURL(resolve(basePath)).href)) as {
  services: ServiceDef[];
};
const changed = changedServices(base.services, services);
if (changed.length === 0) {
  console.log("No added or edited services to check.");
} else {
  const results = await checkServices(changed, [checkUrls, checkMpp]);
  const runUrl = process.env.GITHUB_RUN_ID
    ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : "Local run";
  const body = renderReport(results, new Date().toISOString(), runUrl);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, body);
  console.log(body);
  if (results.some((result) => result.outcome === "fail")) process.exitCode = 1;
}
