import { http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  createJobGroup,
  createJobInfo,
  deleteTreeNode,
  getJobGroups,
  getJobsByGroup,
  LEGACY_DEFINITIONS_ROOT_ID,
  renameTreeNode,
  searchJobs,
  updateJobTags,
} from "@/api/job";
import { workflowHandlers } from "@/mocks/handlers/job";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { jobFolderHandlers } from "@/mocks/handlers/jobFolders";
import { ok } from "@/mocks/lib/response";
import { requireDefined } from "@/test/requireDefined";

const server = setupServer(...workflowHandlers, ...jobFolderHandlers, ...jobFlowHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});

describe("legacy definition tree adapter", () => {
  it("exposes one virtual root without calling a nonexistent jobGroup endpoint", async () => {
    await expect(getJobGroups()).resolves.toEqual([
      expect.objectContaining({ id: LEGACY_DEFINITIONS_ROOT_ID, kind: "group", pid: "" }),
    ]);
  });

  it("combines root folders, root workflows, and jobInfo/page beneath the virtual root", async () => {
    server.use(
      http.get("/api/job-folders/children", () =>
        ok({
          folders: [{ id: 3, name: "etl", parentId: 0 }],
          flows: [{ id: 21, name: "wf-a", type: "JOB_FLOW", status: "ONLINE" }],
        }),
      ),
    );

    const children = await getJobsByGroup(LEGACY_DEFINITIONS_ROOT_ID);
    expect(children).toContainEqual(expect.objectContaining({ id: "group:3", kind: "group" }));
    expect(children).toContainEqual(
      expect.objectContaining({ id: "flow:21", kind: "workflow", pid: LEGACY_DEFINITIONS_ROOT_ID }),
    );
    expect(children.some((node) => node.kind === "task" && node.id.startsWith("job:"))).toBe(true);
  });

  it("filters backend JobType values and workflows client-side", async () => {
    const tasks = (await searchJobs({ types: ["FLINK_SQL"] })).flatMap((group) => group.children ?? []);
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((node) => node.jobType === "FLINK_SQL")).toBe(true);

    const flows = (await searchJobs({ types: ["workflow"] })).flatMap((group) => group.children ?? []);
    expect(flows.length).toBeGreaterThan(0);
    expect(flows.every((node) => node.kind === "workflow")).toBe(true);
  });

  it("creates a folder through /job-folders", async () => {
    await expect(createJobGroup({ name: "etl" })).resolves.toBe("group:31");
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
      http.get("/api/job-folders/children", () =>
        ok({ folders: [], flows: [{ id: 21, name: "wf-a", type: "JOB_FLOW", status: "ONLINE" }] }),
      ),
    );

    const flow = requireDefined(
      (await getJobsByGroup(LEGACY_DEFINITIONS_ROOT_ID)).find((node) => node.kind === "workflow"),
    );
    await expect(updateJobTags(flow.id, ["etl"])).resolves.toEqual(expect.objectContaining({ tags: ["etl"] }));
  });
});
