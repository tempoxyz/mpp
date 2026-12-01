import { describe, expect, it } from "vitest";
import { captureMetrics } from "./pipeline-metrics-test.js";
import { workerMetrics } from "./worker-metrics.js";

describe("workerMetrics", () => {
  it("sends Tempo Worker metrics with service tags through the Pipeline", async () => {
    const capture = captureMetrics();
    await capture.run(() => {
      workerMetrics.gauge("mpp_discovery_mcp_health_ok", 1, {
        endpoint: "public",
      });
    });

    expect(capture.entries()).toEqual([
      expect.objectContaining({
        n: "mpp_discovery_mcp_health_ok",
        v: 1,
        tags: {
          component: "discovery_mcp",
          endpoint: "public",
          repository: "mpp",
          service: "mpp-discovery-service-mcp",
          script_name: "mpp-services-mcp",
        },
      }),
    ]);
  });
});
