import { delay, http, type RequestHandler } from "msw";

import { mockWorkspaces, nextWorkspaceId } from "@/mocks/data/workspace";
import { ipage, parsePageSize } from "@/mocks/lib/page";
import { ok } from "@/mocks/lib/response";
import type { Workspace } from "@/types/workspace";

export const workspaceHandlers: RequestHandler[] = [
  http.get("/api/workspace/list", async () => {
    await delay(150);
    return ok(mockWorkspaces.filter((w) => w.status === "ENABLE"));
  }),

  http.get("/api/workspace/page", async ({ request }) => {
    await delay(200);
    const { page, size } = parsePageSize(new URL(request.url));
    return ok(ipage(mockWorkspaces, page, size));
  }),

  http.post("/api/workspace/create", async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as Omit<Workspace, "id" | "createdAt">;
    const id = nextWorkspaceId();
    mockWorkspaces.push({ ...body, id, createdAt: new Date().toISOString() });
    return ok(id, { status: 201 });
  }),

  http.post("/api/workspace/update", async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as Partial<Workspace> & { id: number };
    const ws = mockWorkspaces.find((w) => w.id === body.id);
    if (!ws) return ok(0);
    Object.assign(ws, body);
    return ok(1);
  }),

  http.get("/api/workspace/delete/:id", async ({ params }) => {
    await delay(200);
    const { id } = params as { id: string };
    const idx = mockWorkspaces.findIndex((w) => w.id === Number(id));
    if (idx !== -1) mockWorkspaces.splice(idx, 1);
    return ok(idx !== -1);
  }),
];
