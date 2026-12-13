import { faker } from "@faker-js/faker";
import { delay, http } from "msw";

import type { LoginRequest } from "@/api/auth";
import { mockWorkspaces } from "@/mocks/data/workspace";
import { fail, ok } from "@/mocks/lib/response";
import type { UserRoles } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

// Mock-only: the backend resolves the current user from the token; here we just
// remember the last username that logged in so /user/info can mirror it.
let lastLoggedInUsername = "admin";

// Aligned target shape for UserRoles (backend /user/info is currently a stub;
// this is what it's expected to return once implemented — see design doc).
const MOCK_USER_ROLES: Record<string, UserRoles> = {
  admin: { global: "SUPER_ADMIN", workspaces: {} },
  user: { workspaces: { 1: "VIEWER", 2: "DEVELOPER" } },
};

export const authHandlers = [
  // POST /api/login
  http.post("/api/login", async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as LoginRequest;
    const available = mockWorkspaces.filter((workspace) => workspace.status === "ENABLE");
    const workspaceId =
      available.find((workspace) => workspace.id === body.workspaceId)?.id ?? available[0]?.id ?? null;

    if (isNonEmptyString(body.ticket) || isNonEmptyString(body.code)) {
      lastLoggedInUsername = "sso-user";
      return ok({ token: faker.string.uuid(), workspaceId });
    }

    if (body.username !== "admin" || body.password !== "111111") {
      return fail(10013, "Invalid username or password");
    }

    lastLoggedInUsername = body.username;
    return ok({ token: faker.string.uuid(), workspaceId });
  }),

  // POST /api/logout
  http.post("/api/logout", async () => {
    await delay(100);
    return ok({ redirectUrl: "" });
  }),

  // GET /api/login/config
  http.get("/api/login/config", async () => {
    await delay(50);
    return ok({ authType: "local", ssoLoginUrl: "" });
  }),

  // GET /api/user/info
  http.get("/api/user/info", async () => {
    await delay(150);
    const roles = MOCK_USER_ROLES[lastLoggedInUsername] ?? MOCK_USER_ROLES["admin"];
    return ok({
      name: lastLoggedInUsername,
      roles,
      status: "NORMAL",
      avatar: "",
    });
  }),
];
