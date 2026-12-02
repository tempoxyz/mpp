import type { MetricBatch, Tags } from "@tempoxyz/cfwm";
import { withWorkerMetrics } from "./pipeline-metrics.js";

export type Observation = { n: string; v: number; tags: Tags };

export function captureMetrics() {
  const batches: MetricBatch[] = [];
  const pending: Promise<void>[] = [];
  const bindings = {
    METRICS_SCRIPT_NAME: "mpp-services-mcp",
    METRICS_STREAM: {
      async send(events: MetricBatch[]) {
        batches.push(...events);
      },
    },
  };
  return {
    entries: (): Observation[] =>
      batches.flatMap(({ metrics }) =>
        metrics.flatMap(({ n, tags, ...entry }) =>
          (entry.t === "h" ? entry.values : [entry.v]).map((v) => ({
            n,
            tags,
            v,
          })),
        ),
      ),
    async run<R>(work: () => R) {
      try {
        return await withWorkerMetrics(
          bindings,
          (promise) => pending.push(promise),
          work,
        );
      } finally {
        for (const promise of pending) await promise;
      }
    },
  };
}
