import { beforeEach, describe, expect, it } from "vitest";

import { STORAGE_KEYS } from "@/constants/storage";

import { addReauthentication, consumeReturnTo, readSsoCallback, rememberReturnTo, safeReturnTo } from "./sso";

describe("SSO helpers", () => {
  beforeEach(() => {
    sessionStorage.removeItem(STORAGE_KEYS.authReturnTo);
  });

  it("reads OIDC and CAS callback parameters", () => {
    expect(readSsoCallback("?code=abc&state=state-1")).toEqual({ code: "abc", state: "state-1" });
    expect(readSsoCallback("?ticket=ST-123")).toEqual({ ticket: "ST-123" });
    expect(readSsoCallback("?other=value")).toBeNull();
  });

  it("allows only internal return paths", () => {
    expect(safeReturnTo("/runs?page=2")).toBe("/runs?page=2");
    expect(safeReturnTo("/runs?page=2#logs")).toBe("/runs?page=2#logs");
    expect(safeReturnTo("https://evil.example")).toBe("/dashboard");
    expect(safeReturnTo("//evil.example")).toBe("/dashboard");
    // Browsers treat a leading backslash like a slash, and strip tabs or
    // newlines before resolving the URL, so all of these are external.
    expect(safeReturnTo("/\\evil.example")).toBe("/dashboard");
    expect(safeReturnTo("/\t/evil.example")).toBe("/dashboard");
    expect(safeReturnTo("/\n/evil.example")).toBe("/dashboard");
    expect(safeReturnTo("//")).toBe("/dashboard");
    expect(safeReturnTo(null)).toBe("/dashboard");
  });

  it("remembers an internal return path once, then falls back to the dashboard", () => {
    rememberReturnTo("/runs?page=2");

    expect(consumeReturnTo()).toBe("/runs?page=2");
    expect(sessionStorage.getItem(STORAGE_KEYS.authReturnTo)).toBeNull();
    expect(consumeReturnTo()).toBe("/dashboard");
  });

  it("rejects an external remembered return path", () => {
    rememberReturnTo("https://evil.example");

    expect(consumeReturnTo()).toBe("/dashboard");
    expect(sessionStorage.getItem(STORAGE_KEYS.authReturnTo)).toBeNull();
  });

  it("adds provider-specific reauthentication parameters", () => {
    expect(addReauthentication("https://idp.example/auth", "OIDC", true)).toContain("prompt=login");
    expect(addReauthentication("https://cas.example/login", "CAS", true)).toContain("renew=true");
  });
});
