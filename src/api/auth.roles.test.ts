import { http as mswHttp, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { getUserInfo } from "./auth";

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

describe("getUserInfo roles", () => {
  it("maps the backend's global and per-workspace roles", async () => {
    server.use(
      mswHttp.get("*/user/info", () =>
        HttpResponse.json({
          code: 0,
          desc: "success",
          data: { name: "alice", roles: { global: "ADMIN", workspaces: { 1: "DEVELOPER" } } },
        }),
      ),
    );

    const user = await getUserInfo("token");

    expect(user).toEqual({
      username: "alice",
      roles: { global: "ADMIN", workspaces: { 1: "DEVELOPER" } },
      status: undefined,
      avatar: undefined,
    });
  });

  it("treats a missing roles field as no grants", async () => {
    server.use(
      mswHttp.get("*/user/info", () => HttpResponse.json({ code: 0, desc: "success", data: { name: "bob" } })),
    );

    await expect(getUserInfo("token")).resolves.toMatchObject({ roles: {} });
  });
});
