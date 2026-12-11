import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getEnvironmentIdentity } from "@/api/environment";

import { environmentHandlers } from "./environment";

const server = setupServer(...environmentHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});
afterEach(() => {
  vi.unstubAllEnvs();
  server.resetHandlers();
});
beforeEach(() => {
  vi.stubEnv("VITE_ENV_LABEL", "");
  vi.stubEnv("VITE_ENV_COLOR", "");
  vi.stubEnv("VITE_ENV_HEADER", "");
  vi.stubEnv("VITE_ENV_WATERMARK", "");
});

describe("environment identity sources", () => {
  it("returns no marker when neither source supplies a label", async () => {
    expect(await getEnvironmentIdentity()).toBeNull();
  });

  it("uses the backend identity when the mode label is empty", async () => {
    const identity = { label: "US PROD", color: "#B42332", header: true, watermark: true };
    server.use(http.get("/api/ui/environment", () => HttpResponse.json(identity)));
    vi.stubEnv("VITE_ENV_WATERMARK", "false");

    expect(await getEnvironmentIdentity()).toEqual({ ...identity, showLabel: true });
  });

  it.each([
    { header: false, watermark: false },
    { header: false, watermark: true },
    { header: true, watermark: false },
  ])("shows the label with header=$header and watermark=$watermark", async ({ header, watermark }) => {
    const backend = vi.fn(() => HttpResponse.json(null));
    server.use(http.get("/api/ui/environment", backend));
    vi.stubEnv("VITE_ENV_LABEL", "STAGING");
    vi.stubEnv("VITE_ENV_COLOR", "#B42332");
    vi.stubEnv("VITE_ENV_HEADER", String(header));
    vi.stubEnv("VITE_ENV_WATERMARK", String(watermark));

    expect(await getEnvironmentIdentity()).toEqual({
      label: "STAGING",
      color: "#B42332",
      showLabel: true,
      header,
      watermark,
    });
    expect(backend).not.toHaveBeenCalled();
  });

  it("configures the top line with no label", async () => {
    vi.stubEnv("VITE_ENV_HEADER", "true");
    vi.stubEnv("VITE_ENV_WATERMARK", "true");

    expect(await getEnvironmentIdentity()).toMatchObject({ showLabel: false, header: true, watermark: false });
  });
});
