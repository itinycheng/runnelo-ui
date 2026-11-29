import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { setupServer } from "msw/node";
import { authHandlers } from "@/mocks/handlers/auth";
import { login, logout, getLoginConfig, getUserInfo } from "@/api/auth";
import { http } from "msw";
import { ok } from "@/mocks/lib/response";

const server = setupServer(...authHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

describe("auth handlers", () => {
  it("login unwraps to {token, workspaceId}", async () => {
    const res = await login({ username: "admin", password: "111111" });
    expect(typeof res.token).toBe("string");
    expect(res.workspaceId).toBe(1);
  });

  it("login with bad credentials rejects with the backend envelope code", async () => {
    await expect(login({ username: "admin", password: "wrong" })).rejects.toMatchObject({ code: 10013 });
    await expect(login({ username: "nobody", password: "111111" })).rejects.toMatchObject({ code: 10013 });
  });

  it("accepts OIDC and CAS callback credentials", async () => {
    await expect(login({ code: "code-1", state: "state-1" })).resolves.toEqual(
      expect.objectContaining({ token: expect.any(String), workspaceId: 1 }),
    );
    await expect(login({ ticket: "ST-1" })).resolves.toEqual(
      expect.objectContaining({ token: expect.any(String), workspaceId: 1 }),
    );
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

  it("ignores fixed legacy role labels and accepts an explicit unscoped token", async () => {
    server.use(
      http.get("/api/user/info", ({ request }) => {
        expect(request.headers.get("X-Token")).toBe("pending-token");
        expect(request.headers.has("X-Workspace-Id")).toBe(false);
        return ok({ name: "legacy-user", roles: ["admin", "common"] });
      }),
    );

    await expect(getUserInfo("pending-token")).resolves.toMatchObject({
      username: "legacy-user",
      roles: {},
      legacyWorkspaceAccess: true,
    });
  });

  it("logout returns a redirectUrl", async () => {
    const res = await logout("some-token");
    expect(res).toHaveProperty("redirectUrl");
  });
});
