import { http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { getLoginConfig, getUserInfo, login, logout } from "@/api/auth";
import { authHandlers } from "@/mocks/handlers/auth";
import { ok } from "@/mocks/lib/response";

const server = setupServer(...authHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});
afterEach(() => {
  server.resetHandlers();
});

describe("auth handlers", () => {
  it("login unwraps to {token, workspaceId}", async () => {
    const res = await login({ username: "admin", password: "111111" });
    expect(typeof res.token).toBe("string");
    expect(res.workspaceId).toBeTypeOf("number");
  });

  it("login with bad credentials rejects with the backend envelope code", async () => {
    await expect(login({ username: "admin", password: "wrong" })).rejects.toMatchObject({ code: 10013 });
    await expect(login({ username: "nobody", password: "111111" })).rejects.toMatchObject({ code: 10013 });
  });

  it("accepts OIDC and CAS callback credentials", async () => {
    const oidc = await login({ code: "code-1", state: "state-1" });
    expect(oidc.workspaceId).toBeTypeOf("number");
    expect(oidc.token).toBeTypeOf("string");
    const cas = await login({ ticket: "ST-1" });
    expect(cas.workspaceId).toBe(oidc.workspaceId);
    expect(cas.token).toBeTypeOf("string");
  });

  it("normalizes the backend's lowercase local auth type", async () => {
    const config = await getLoginConfig();
    expect(config.authType).toBe("LOCAL");
  });

  it("user/info returns SUPER_ADMIN for admin", async () => {
    await login({ username: "admin", password: "111111" });
    const user = await getUserInfo();
    expect(user.username).toBe("admin");
    expect(user.roles.global).toBe("SUPER_ADMIN");
  });

  it("accepts an explicit unscoped token and returns the real roles", async () => {
    server.use(
      http.get("/api/user/info", ({ request }) => {
        expect(request.headers.get("X-Token")).toBe("pending-token");
        expect(request.headers.has("X-Workspace-Id")).toBe(false);
        return ok({ name: "legacy-user", roles: { workspaces: { 1: "VIEWER" } } });
      }),
    );

    await expect(getUserInfo("pending-token")).resolves.toMatchObject({
      username: "legacy-user",
      roles: { workspaces: { 1: "VIEWER" } },
    });
  });

  it("logout returns a redirectUrl", async () => {
    const res = await logout("some-token");
    expect(res).toHaveProperty("redirectUrl");
  });
});
