import { faker } from "@faker-js/faker";
import { delay, http } from "msw";

import { mockWorkspaces } from "@/mocks/data/workspace";
import { fail, ok } from "@/mocks/lib/response";
import type { LoginRequest } from "@/types/auth";
import type { UserRoles } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

const mockAccounts = {
  admin: { id: 1, roles: { global: "SUPER_ADMIN", workspaces: { 101: "DEVELOPER" } } },
  "sso-user": { id: 2, roles: { workspaces: { 1: "VIEWER", 102: "DEVELOPER" } } },
} satisfies Record<string, { id: number; roles: UserRoles }>;

type MockUsername = keyof typeof mockAccounts;

function mockUsername(request: Request): MockUsername {
  return request.headers.get("X-Token")?.startsWith("mock-sso-user:") === true ? "sso-user" : "admin";
}

export function listMockWorkspaces(request: Request, username = mockUsername(request)) {
  const { id, roles } = mockAccounts[username];
  return mockWorkspaces
    .filter((workspace) => {
      if (workspace.status === "DELETED") return false;
      if (workspace.type === "PERSONAL") return workspace.ownerId === id;
      return "global" in roles || workspace.id in roles.workspaces;
    })
    .sort((a, b) => Number(b.type === "PERSONAL") - Number(a.type === "PERSONAL") || a.id - b.id);
}

export const authHandlers = [
  // POST /api/login
  http.post("/api/login", async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as LoginRequest;
    const sso = isNonEmptyString(body.ticket) || isNonEmptyString(body.code);
    if (!sso && (body.username !== "admin" || body.password !== "111111")) {
      return fail(10013, "Invalid username or password");
    }

    const username = sso ? "sso-user" : "admin";
    const available = listMockWorkspaces(request, username);
    const workspaceId =
      available.find((workspace) => workspace.id === body.workspaceId)?.id ?? available[0]?.id ?? null;
    return ok({ token: `mock-${username}:${faker.string.uuid()}`, workspaceId });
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
  http.get("/api/user/info", async ({ request }) => {
    await delay(150);
    const name = mockUsername(request);
    return ok({
      name,
      roles: mockAccounts[name].roles,
      avatar: "",
    });
  }),
];
