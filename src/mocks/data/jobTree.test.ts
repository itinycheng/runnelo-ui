import { http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  createJobInfo,
  DEFINITIONS_ROOT_ID,
  deleteTreeNode,
  getJobGroups,
  getJobsByGroup,
  renameTreeNode,
  updateJobTags,
} from "@/api/job";
import { workflowHandlers } from "@/mocks/handlers/job";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { jobFolderHandlers } from "@/mocks/handlers/jobFolders";
import { fail, ok } from "@/mocks/lib/response";
import { useJobStore } from "@/stores/jobStore";
import { requireDefined } from "@/test/requireDefined";

const server = setupServer(...workflowHandlers, ...jobFolderHandlers, ...jobFlowHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

describe("legacy definition tree adapter", () => {
  it("shows real root folders as siblings of the unfiled definitions group", async () => {
    const folders = [
      { id: 3, name: "etl", parentId: 0 },
      { id: 4, name: "reports", parentId: 0 },
    ];
    server.use(
      http.get("/api/job-folders", () => ok(folders)),
      http.get("/api/jobFlow/page", () =>
        ok({
          records: [{ id: 21, name: "wf-a", type: "JOB_FLOW", status: "ONLINE" }],
          total: 1,
          size: 1_000,
          current: 1,
          pages: 1,
        }),
      ),
    );

    expect((await getJobGroups()).map(({ id, pid }) => [id, pid])).toEqual([
      [DEFINITIONS_ROOT_ID, ""],
      ["group:3", ""],
      ["group:4", ""],
    ]);
    const children = await getJobsByGroup(DEFINITIONS_ROOT_ID);
    expect(children.some((node) => node.kind === "group")).toBe(false);
    expect(children).toContainEqual(
      expect.objectContaining({ id: "flow:21", kind: "workflow", pid: DEFINITIONS_ROOT_ID }),
    );
  });

  it("keeps the tree and open tabs unchanged when the server rejects a workflow type", async () => {
    server.use(http.post("/api/jobFlow/create", () => fail(1001, "Invalid job flow type")));
    const { createWorkflow, treeData, openTabs, activeTabKey } = useJobStore.getState();
    await expect(createWorkflow("unsupported", DEFINITIONS_ROOT_ID, "FLINK")).rejects.toThrow("Invalid job flow type");
    expect(useJobStore.getState()).toMatchObject({ treeData, openTabs, activeTabKey });
  });

  it("creates, renames and deletes a task through legacy jobInfo endpoints", async () => {
    const created = await createJobInfo({
      name: "legacy-task",
      type: "SHELL",
      execMode: "BATCH",
      routeUrl: [1],
      subject: "echo ok",
      config: { type: "SHELL", retryTimes: 0, retryInterval: "5s", timeout: "60s" },
    });
    const nodeId = `job:${String(created.id)}`;
    await expect(renameTreeNode({ id: nodeId, name: "renamed-task" })).resolves.toBe(nodeId);
    await expect(deleteTreeNode(nodeId)).resolves.toBe(true);
  });

  it("updates workflow tags through get + update", async () => {
    server.use(
      http.get("/api/jobFlow/page", () =>
        ok({
          records: [{ id: 21, name: "wf-a", type: "JOB_FLOW", status: "ONLINE" }],
          total: 1,
          size: 1_000,
          current: 1,
          pages: 1,
        }),
      ),
    );

    const flow = requireDefined((await getJobsByGroup(DEFINITIONS_ROOT_ID)).find((node) => node.kind === "workflow"));
    await expect(updateJobTags(flow.id, ["etl"])).resolves.toEqual(expect.objectContaining({ tags: ["etl"] }));
  });
});
