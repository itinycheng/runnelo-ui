import { delay, http, type RequestHandler } from "msw";

import type { WorkspaceFields } from "@/api/workspace";
import { mockWorkspaces, nextWorkspaceId } from "@/mocks/data/workspace";
import { listMockWorkspaces } from "@/mocks/handlers/auth";
import { ipage, parsePageSize } from "@/mocks/lib/page";
import { ok } from "@/mocks/lib/response";
import type { Workspace } from "@/types/workspace";

export const workspaceHandlers: RequestHandler[] = [
  http.get("/api/workspace/list", async ({ request }) => {
    await delay(150);
    return ok(listMockWorkspaces(request));
  }),

  http.get("/api/workspace/page", async ({ request }) => {
    await delay(200);
    const { page, size } = parsePageSize(new URL(request.url));
    return ok(
      ipage(
        mockWorkspaces.filter((workspace) => workspace.status !== "DELETED"),
        page,
        size,
      ),
    );
  }),

  http.post("/api/workspace/create", async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as WorkspaceFields;
    const workspace: Workspace = {
      ...body,
      id: nextWorkspaceId(),
      type: "SHARED",
      createTime: new Date().toISOString(),
    };
    mockWorkspaces.push(workspace);
    return ok(workspace, { status: 201 });
  }),

  http.post("/api/workspace/update", async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as Partial<WorkspaceFields> & { id: number };
    const ws = mockWorkspaces.find((w) => w.id === body.id);
    if (!ws) return ok(0);
    Object.assign(ws, body);
    return ok(ws);
  }),

  http.get("/api/workspace/delete/:id", async ({ params }) => {
    await delay(200);
    const { id } = params as { id: string };
    const idx = mockWorkspaces.findIndex((w) => w.id === Number(id));
    if (idx !== -1) mockWorkspaces.splice(idx, 1);
    return ok(idx !== -1);
  }),
];
