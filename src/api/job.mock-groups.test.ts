import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { jobTreeStore } from "@/mocks/data/jobTree";
import { workflowHandlers } from "@/mocks/handlers/job";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { useJobStore } from "@/stores/jobStore";
import { requireDefined } from "@/test/requireDefined";

import {
  createJobGroup,
  createJobInfo,
  deleteJobGroup,
  getJobGroups,
  getJobInfo,
  getJobsByGroup,
  listJobsForFlow,
} from "./job";
import { createJobFlow, getWorkflowCanvas } from "./jobFlow";

vi.mock("@/config", () => ({
  API: { baseURL: "/api", timeout: 30_000 },
  USE_MOCK_DEFINITION_GROUPS: true,
}));

const server = setupServer(...workflowHandlers, ...jobFlowHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});

describe("mock definition groups", () => {
  it("lists multiple roots and rejects a third folder level", async () => {
    expect((await getJobGroups()).length).toBeGreaterThan(1);

    const rootId = await createJobGroup({ name: "New root" });
    try {
      const subgroupId = await createJobGroup({ name: "One level down", pid: rootId });
      expect(await getJobsByGroup(rootId)).toContainEqual(
        expect.objectContaining({ id: subgroupId, kind: "group", pid: rootId }),
      );
      await expect(createJobGroup({ name: "Too deep", pid: subgroupId })).rejects.toThrow();
    } finally {
      await deleteJobGroup(rootId);
    }
  });

  it("keeps new tasks and workflows in their chosen root", async () => {
    const rootId = await createJobGroup({ name: "Definitions for placement" });
    try {
      const previousRefs = new Set([...jobTreeStore.values()].map((node) => node.refId));
      const flowId = await createJobFlow(
        { name: "Example flow", type: "JOB_FLOW", config: { parallelism: 1 }, timeout: { enable: false } },
        rootId,
      );
      const task = await createJobInfo(
        {
          name: "Example task",
          flowId,
          type: "SHELL",
          execMode: "BATCH",
          routeUrl: [1],
          subject: "echo ok",
          config: { type: "SHELL", retryTimes: 0, retryInterval: "5s", timeout: "60s" },
        },
        rootId,
      );

      expect(previousRefs.has(flowId)).toBe(false);
      expect(previousRefs.has(task.id)).toBe(false);

      const children = await getJobsByGroup(rootId);
      expect(children).toContainEqual(expect.objectContaining({ kind: "workflow", refId: flowId, pid: rootId }));
      expect(children).toContainEqual(expect.objectContaining({ kind: "task", refId: task.id, pid: rootId }));
      const additional = await Promise.all(
        ["Second", "Third", "Fourth"].map((name) => createJobInfo({ ...task, name }, rootId)),
      );
      const jobs = await listJobsForFlow(flowId);
      expect(jobs.map((job) => job.id).sort()).toEqual([task, ...additional].map((job) => job.id).sort());
      await expect(getWorkflowCanvas(flowId)).resolves.toEqual({
        type: "JOB_FLOW",
        graph: { nodes: [], edges: [] },
        folderPath: ["Definitions for placement"],
      });
    } finally {
      await deleteJobGroup(rootId);
    }
  });
});

describe("mock task settings", () => {
  it("keeps task settings while the editor saves the same task", async () => {
    const rootId = await createJobGroup({ name: "Settings root" });
    try {
      const task = await createJobInfo(
        {
          name: "Own settings",
          type: "SHELL",
          execMode: "BATCH",
          routeUrl: [1],
          subject: "echo ok",
          config: { type: "SHELL", retryTimes: 0, retryInterval: "5s", timeout: "60s" },
        },
        rootId,
      );
      const node = requireDefined((await getJobsByGroup(rootId)).find((item) => item.refId === task.id));
      useJobStore.setState({
        treeData: [],
        openTabs: [{ key: node.id, node }],
      });

      const settings = await useJobStore.getState().loadJobFlow(node.id);
      expect(settings?.name).toBe("Own settings");
      await Promise.all([
        useJobStore.getState().saveJobFlow(node.id, {
          ...requireDefined(settings),
          cronExpr: "0 0 9 * * ?",
          alerts: [{ alertId: 7, statuses: ["FAILURE"] }],
        }),
        useJobStore.getState().saveJobInfo(node.id, { ...task, subject: "echo latest", params: { region: "east" } }),
      ]);

      expect(await useJobStore.getState().loadJobFlow(node.id)).toMatchObject({
        cronExpr: "0 0 9 * * ?",
        params: { region: "east" },
        alerts: [{ alertId: 7, statuses: ["FAILURE"] }],
      });
      expect(await getJobInfo(requireDefined(task.id))).toMatchObject({
        subject: "echo latest",
        params: { region: "east" },
      });

      const seeded = requireDefined(
        [...jobTreeStore.values()].find((item) => item.kind === "task" && item.refId !== task.id),
      );
      const seededInfo = await getJobInfo(requireDefined(seeded.refId));
      useJobStore.setState({ treeData: [seeded] });
      const seededSettings = await useJobStore.getState().loadJobFlow(seeded.id);
      await useJobStore
        .getState()
        .saveJobFlow(seeded.id, { ...requireDefined(seededSettings), params: { checked: true } });
      const jobs = await listJobsForFlow(requireDefined(seededInfo.flowId));
      expect(new Set(jobs.map((job) => job.id)).size).toBe(jobs.length);
    } finally {
      await deleteJobGroup(rootId);
    }
  });
});
