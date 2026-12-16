import { http as mswHttp, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { reportAppError } from "@/app/errorFeedback";
import { STORAGE_KEYS } from "@/constants/storage";

import { AUTH_EXPIRED_EVENT, http, unwrapEnvelope } from "./request";

vi.mock("@/app/errorFeedback", () => ({ reportAppError: vi.fn() }));

describe("unwrapEnvelope", () => {
  it("unwraps a success envelope to its data", () => {
    expect(unwrapEnvelope({ code: 0, desc: "success", data: { id: 1 } })).toEqual({ id: 1 });
  });

  it("throws with desc on a non-zero code", () => {
    expect(() => unwrapEnvelope({ code: 500, desc: "boom", data: null })).toThrow("boom");
  });

  it("passes through a plain (non-envelope) body unchanged", () => {
    const plain = { total: 3, data: [1, 2, 3] as number[] };
    // no `code` field -> not an envelope -> returned as-is
    expect(unwrapEnvelope(plain)).toBe(plain);
  });
});

const server = setupServer(
  mswHttp.get("/api/ok", () => HttpResponse.json({ code: 0, desc: "success", data: { v: 1 } })),
  mswHttp.get("/api/biz", () => HttpResponse.json({ code: 1, desc: "boom", data: null })),
  mswHttp.get("/api/network-a", () => HttpResponse.error()),
  mswHttp.get("/api/network-b", () => HttpResponse.error()),
  mswHttp.get("/api/unauthorized", () => HttpResponse.json({ message: "unauthorized" }, { status: 401 })),
  mswHttp.get("/api/expired-envelope", () => HttpResponse.json({ code: 401, desc: "Expired", data: null })),
  mswHttp.get("/api/headers", ({ request }) =>
    HttpResponse.json({
      code: 0,
      desc: "success",
      data: { token: request.headers.get("X-Token"), workspace: request.headers.get("X-Workspace-Id") },
    }),
  ),
);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});
afterEach(() => {
  vi.mocked(reportAppError).mockClear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("http interceptor envelope handling", () => {
  it("resolves code:0 to data", async () => {
    await expect(http.get("/ok")).resolves.toEqual({ v: 1 });
  });
  it("rejects code!==0 and publishes a detailed app error", async () => {
    await expect(http.get("/biz")).rejects.toThrow("boom");
    expect(vi.mocked(reportAppError).mock.calls.at(-1)?.[0].key).toContain("business");
    expect(reportAppError).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "boom",
        code: 1,
        method: "get",
        url: "/biz",
      }),
    );
  });
  it("suppressErrorToast rejects without publishing global feedback", async () => {
    await expect(http.get("/biz", { suppressErrorToast: true })).rejects.toThrow("boom");
    expect(reportAppError).not.toHaveBeenCalled();
  });
  it("deduplicates network failures from different endpoints into one notice", async () => {
    await Promise.allSettled([http.get("/network-a"), http.get("/network-b")]);

    const keys = vi.mocked(reportAppError).mock.calls.map(([notice]) => notice.key);
    expect(keys).toEqual(["network", "network"]);
  });
  it("does not report session expiry while already on the hash login route", async () => {
    window.history.replaceState(null, "", "/#/login");
    localStorage.setItem(STORAGE_KEYS.token, "token-1");

    await expect(http.get("/unauthorized")).rejects.toThrow();
    expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
    expect(reportAppError).not.toHaveBeenCalled();
  });
  it("expires the active session on a backend 401 envelope", async () => {
    localStorage.setItem(STORAGE_KEYS.token, "token-1");
    localStorage.setItem(STORAGE_KEYS.workspaceId, "7");
    localStorage.setItem("platform_token", "legacy-token");
    localStorage.setItem("platform_workspace_id", "5");
    const expired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, expired, { once: true });

    try {
      await expect(http.get("/expired-envelope")).rejects.toMatchObject({ code: 401 });

      expect(expired).toHaveBeenCalledOnce();
      expect(localStorage.getItem(STORAGE_KEYS.token)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.workspaceId)).toBeNull();
      expect(localStorage.getItem("platform_token")).toBe("legacy-token");
      expect(localStorage.getItem("platform_workspace_id")).toBe("5");
      expect(reportAppError).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener(AUTH_EXPIRED_EVENT, expired);
    }
  });
  it("does not expire the active session when a different token is rejected", async () => {
    localStorage.setItem(STORAGE_KEYS.token, "current-token");

    await expect(http.get("/expired-envelope", { sessionToken: "previous-token" })).rejects.toMatchObject({
      code: 401,
    });

    expect(localStorage.getItem(STORAGE_KEYS.token)).toBe("current-token");
    expect(reportAppError).not.toHaveBeenCalled();
  });
  it("uses the legacy backend authentication and workspace headers", async () => {
    localStorage.setItem("runnelo.auth.token", "token-1");
    localStorage.setItem("runnelo.workspaceId", "7");
    await expect(http.get("/headers")).resolves.toEqual({ token: "token-1", workspace: "7" });
  });

  it("ignores session keys outside the Runnelo namespace when sending requests", async () => {
    localStorage.setItem("token", "unprefixed-token");
    localStorage.setItem("workspaceId", "3");
    localStorage.setItem("platform_token", "legacy-token");
    localStorage.setItem("platform_workspace_id", "5");

    await expect(http.get("/headers")).resolves.toEqual({ token: null, workspace: null });
  });
});
