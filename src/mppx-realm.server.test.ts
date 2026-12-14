import { Challenge } from "mppx";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  [undefined, "mpp.dev"],
  ["mpp.sh", "mpp.dev"],
  ["api.example.com", "api.example.com"],
])("advertises the paid ping realm for REALM=%s", async (configured, expected) => {
  vi.stubEnv("REALM", configured);
  vi.stubEnv(
    "VITE_DEFAULT_CURRENCY",
    "0x20c0000000000000000000006a37DA5C996874BE",
  );
  const { GET } = await import("./pages/_api/api/ping/paid");
  const response = await GET(new Request("https://mpp.dev/api/ping/paid"));
  expect(response.status).toBe(402);
  expect(Challenge.fromResponse(response).realm).toBe(expected);
});
