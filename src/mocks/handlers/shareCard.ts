import { http, type RequestHandler } from "msw";

import { mockShareCard } from "@/mocks/data/shareCard";
import { fail, ok } from "@/mocks/lib/response";

export const shareCardHandlers: RequestHandler[] = [
  http.get("/api/share-preview/:kind/:id", ({ params, request }) => {
    const { kind, id } = params as { kind: string; id: string };
    const workspaceId = Number(new URL(request.url).searchParams.get("workspaceId"));
    if ((kind !== "task" && kind !== "workflow") || !Number.isSafeInteger(workspaceId) || workspaceId < 1)
      return fail(1400, "Invalid share card preview");
    const summary = mockShareCard(kind, Number(id), workspaceId);
    return summary ? ok(summary) : fail(1404, "Definition not found");
  }),
];
