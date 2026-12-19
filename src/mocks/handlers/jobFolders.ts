import { http } from "msw";

import { ok } from "@/mocks/lib/response";

/**
 * Contract stubs for the backend folder API (`/job-folders`). Mock mode drives the
 * Explorer through `/jobTree/*`; these handlers only serve tests that exercise the
 * real-backend branch. Tests override them with their own folder trees.
 */
export const jobFolderHandlers = [
  http.get("/api/job-folders", () => ok([])),
  http.get("/api/job-folders/children", () => ok({ folders: [], flows: [] })),
  http.get("/api/job-folders/:folderId/children", () => ok({ folders: [], flows: [] })),
  http.get("/api/job-folders/deleted", () => ok([])),
  http.get("/api/job-folders/:folderId", ({ params }) =>
    ok({ id: Number(params["folderId"]), name: "folder", parentId: 0 }),
  ),
  http.post("/api/job-folders", () => ok(31)),
  http.put("/api/job-folders/:folderId", ({ params }) => ok(Number(params["folderId"]))),
  http.delete("/api/job-folders/:folderId", ({ params }) => ok(Number(params["folderId"]))),
];
