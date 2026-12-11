import { describe, expect, it } from "vitest";

import { parseApiEnvironment } from "./apiEnvironment";

describe("API build settings", () => {
  it("preserves root-relative requests by default in direct mode", () => {
    expect(parseApiEnvironment({})).toEqual({ mode: "direct", baseURL: "", timeout: 30_000 });
  });

  it("uses the mock handlers' fixed prefix", () => {
    expect(parseApiEnvironment({ VITE_API_MODE: "mock" })).toMatchObject({ mode: "mock", baseURL: "/api" });
    expect(() => parseApiEnvironment({ VITE_API_MODE: "mock", VITE_API_BASE_URL: "/backend" })).toThrow(
      "Mock mode requires VITE_API_BASE_URL=/api",
    );
  });

  it("uses the same normalized prefix for the client and proxy", () => {
    const proxyTarget = "http://127.0.0.1:9104";
    expect(
      parseApiEnvironment({
        VITE_API_MODE: "proxy",
        VITE_API_PROXY: proxyTarget,
        VITE_API_BASE_URL: "/api/",
        VITE_API_TIMEOUT: "15000",
      }),
    ).toEqual({ mode: "proxy", baseURL: "/api", timeout: 15_000, proxyTarget });
  });

  it.each(["", "-1", "0", "Infinity", "abc"])("rejects an invalid timeout (%s)", (timeout) => {
    expect(() => parseApiEnvironment({ VITE_API_TIMEOUT: timeout })).toThrow("VITE_API_TIMEOUT");
  });

  it.each([
    [{ VITE_API_MODE: "typo" }, "VITE_API_MODE"],
    [{ VITE_API_MODE: "" }, "VITE_API_MODE"],
    [{ VITE_API_MODE: "proxy" }, "VITE_API_PROXY"],
    [{ VITE_API_MODE: "proxy", VITE_API_PROXY: "ftp://localhost" }, "VITE_API_PROXY"],
    [{ VITE_API_MODE: "proxy", VITE_API_BASE_URL: "https://example.test" }, "VITE_API_BASE_URL"],
    [{ VITE_API_MODE: "proxy", VITE_API_BASE_URL: "/" }, "VITE_API_BASE_URL"],
  ])("rejects unsupported API settings %j", (env, setting) => {
    expect(() => parseApiEnvironment(env)).toThrow(setting);
  });
});
