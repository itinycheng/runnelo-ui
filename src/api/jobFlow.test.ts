import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { setupServer } from "msw/node";
import { jobFlowHandlers } from "@/mocks/handlers/jobFlow";
import { workflowHandlers } from "@/mocks/handlers/job";
import { runHandlers } from "@/mocks/handlers/run";
import { auditHandlers } from "@/mocks/handlers/audit";
import { STORAGE_KEYS } from "@/constants/storage";
import { createJobInfo, getJobInfo, listJobsForFlow, updateJobInfo } from "./job";
import { getJobRunLog, getTaskRuns } from "./run";
import { resolveTaskRunTarget, submitTaskRun } from "./taskRun";
import { getTaskChangeHistory } from "./taskHistory";
import { jobTreeStore } from "@/mocks/data/jobTree";
import {
  createJobFlow,
  getJobFlow,
  updateJobFlow,
  copyJobFlow,
  startSchedule,
  stopSchedule,
  runFlowOnce,
  getWorkflowCanvas,
  updateFlowGraph,
  previewCron,
} from "./jobFlow";

const server = setupServer(...jobFlowHandlers, ...workflowHandlers, ...runHandlers, ...auditHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

describe("jobFlow API + mock", () => {
  it("seeds persisted-looking DAG data for mock tree workflows", async () => {
    const workflow = [...jobTreeStore.values()].find((node) => node.kind === "workflow" && node.refId != null);
    expect(workflow?.refId).toBeDefined();

    const { graph } = await getWorkflowCanvas(workflow!.refId!);
    expect(graph.nodes).toHaveLength(3);
    expect(graph.edges).toHaveLength(2);
    await expect(listJobsForFlow(workflow!.refId!)).resolves.toEqual(
      expect.arrayContaining(graph.nodes.map((node) => expect.objectContaining({ id: node.jobId }))),
    );
  });

  it("creates then gets a JobFlow", async () => {
    const id = await createJobFlow({ name: "f1", type: "JOB_FLOW", cronExpr: "0 0 * * *", config: { parallelism: 2 } });
    expect(typeof id).toBe("number");
    const flow = await getJobFlow(id);
    expect(flow.name).toBe("f1");
    expect(flow.status).toBe("OFFLINE");
  });

  it("start/stop schedule flips status", async () => {
    const id = await createJobFlow({ name: "f2", type: "JOB_FLOW" });
    await startSchedule(id);
    expect((await getJobFlow(id)).status).toBe("SCHEDULING");
    await stopSchedule(id);
    expect((await getJobFlow(id)).status).toBe("ONLINE");
  });

  it("update merges and runOnce returns an id", async () => {
    const id = await createJobFlow({ name: "f3", type: "JOB_FLOW" });
    await updateJobFlow({ id, name: "f3-renamed", type: "JOB_FLOW" });
    expect((await getJobFlow(id)).name).toBe("f3-renamed");
    expect(typeof (await runFlowOnce(id))).toBe("number");
  });

  it("rejects non-numeric ids like the legacy Long path variable", async () => {
    await expect(getJobFlow("wf-abc123")).rejects.toThrow("工作流 ID 必须是数字");
  });

  it("copies a JobFlow under a new id", async () => {
    const id = await createJobFlow({ name: "f4", type: "JOB_FLOW" });
    const copyId = await copyJobFlow(id);
    expect(typeof copyId).toBe("number");
    expect(copyId).not.toBe(id);
  });

  it("uses the backend Quartz parser for schedule previews", async () => {
    await expect(previewCron("0 0 0 * * ?")).resolves.toEqual(["2026-09-28 00:00:00", "2026-09-29 00:00:00"]);
    await expect(previewCron("0 0 * * *")).rejects.toThrow("Invalid cron expression");
  });
});

it("writes only graph structure and preserves legacy layouts and conditions", async () => {
  const flowId = await createJobFlow({ name: "legacy-flow", type: "JOB_FLOW" });
  const job = await createJobInfo({
    name: "extract",
    flowId,
    type: "MYSQL_SQL",
    execMode: "BATCH",
    routeUrl: [1],
    subject: "select 1",
    config: { type: "MYSQL_SQL", retryTimes: 0, retryInterval: "5s", dsId: 1 },
  });
  await expect(listJobsForFlow(flowId)).resolves.toContainEqual(expect.objectContaining({ id: job.id, flowId }));
  await updateFlowGraph(flowId, {
    nodes: [
      {
        id: "canvas-draft",
        jobId: job.id,
        taskType: job.type,
        label: "Stale canvas name",
        subject: "select 2",
        precondition: "ANY_MATCHED",
        layoutId: "original-layout",
        layoutType: "SQL",
        x: 10,
        y: 20,
      },
    ],
    edges: [],
  });

  await expect(getJobInfo(job.id!)).resolves.toMatchObject({ name: "extract", subject: "select 1" });
  await expect(getWorkflowCanvas(flowId).then(({ graph }) => graph)).resolves.toEqual({
    nodes: [
      expect.objectContaining({
        id: "1",
        jobId: job.id,
        label: "extract",
        precondition: "ANY_MATCHED",
        layoutId: "original-layout",
        layoutType: "SQL",
        x: 10,
        y: 20,
      }),
    ],
    edges: [],
  });
});

it("runs only the selected task in a saved DAG or legacy task list", async () => {
  const flowId = await createJobFlow({ name: "scheduled-dag", type: "JOB_FLOW" });
  const task = await createJobInfo({ name: "selected", flowId, type: "SHELL", execMode: "BATCH", routeUrl: [1] });
  const other = await createJobInfo({ ...task, name: "upstream" });
  await startSchedule(flowId);
  await updateFlowGraph(flowId, {
    nodes: [
      { id: "71", jobId: other.id, taskType: "SHELL", label: other.name, x: 0, y: 0 },
      { id: "72", jobId: task.id, taskType: "SHELL", label: task.name, x: 100, y: 0 },
    ],
    edges: [{ id: "edge", source: "71", target: "72", status: "success" }],
  });
  const canvas = { workflowId: flowId, vertexId: "72", pendingPlacement: false };
  await expect(resolveTaskRunTarget(task, { ...canvas, vertexId: "71" })).rejects.toMatchObject({
    reason: "runNeedsPlacement",
  });
  const target = await resolveTaskRunTarget(task, canvas);
  expect(target.startJobId).toBe(72);
  await submitTaskRun(target);
  const { data } = await getTaskRuns(task.id!, 1);
  expect(data).toEqual([expect.objectContaining({ jobId: String(task.id), name: "selected" })]);
  expect(data[0].id).not.toBe(String(flowId));
  await expect(getJobRunLog(data[0].id)).resolves.toMatchObject({
    content: expect.stringContaining("selected: SUCCESS"),
  });
  await expect(getTaskRuns(other.id!, 1)).resolves.toMatchObject({ total: 0 });

  const listId = await createJobFlow({ name: "legacy-list", type: "JOB_LIST" });
  const listTask = await createJobInfo({ ...task, name: "list task", flowId: listId });
  await expect(resolveTaskRunTarget(listTask)).rejects.toMatchObject({ reason: "runNeedsOnline" });
  await stopSchedule(listId);
  const listTarget = await resolveTaskRunTarget(listTask);
  expect(listTarget.startJobId).toBe(listTask.id);
  await submitTaskRun(listTarget);
  await expect(getTaskRuns(listTask.id!, 1)).resolves.toMatchObject({
    data: [expect.objectContaining({ jobId: String(listTask.id) })],
  });
});

it("keeps task change history scoped to the saved task and workspace after clean runs", async () => {
  const previous = localStorage.getItem(STORAGE_KEYS.workspaceId);
  localStorage.setItem(STORAGE_KEYS.workspaceId, "1");
  try {
    const flowId = await createJobFlow({ name: "task-list", type: "JOB_LIST" });
    await stopSchedule(flowId);
    const task = await createJobInfo({ name: "task", flowId, type: "SHELL", execMode: "BATCH", routeUrl: [1] });
    const other = await createJobInfo({ ...task, name: "other task" });
    await expect(getTaskChangeHistory(1, task.id!, 1)).resolves.toMatchObject({
      total: 1,
      data: [expect.objectContaining({ action: "INSERT", target: String(task.id) })],
    });
    await updateJobInfo({ ...task, name: "edited task" });
    const target = await resolveTaskRunTarget(task);
    await submitTaskRun(target);
    await submitTaskRun(target);
    await expect(getTaskRuns(task.id!, 1)).resolves.toMatchObject({ total: 2 });
    await expect(getTaskChangeHistory(1, task.id!, 1)).resolves.toMatchObject({
      total: 2,
      data: [
        expect.objectContaining({ action: "UPDATE", detail: expect.stringContaining("edited task") }),
        expect.objectContaining({ action: "INSERT" }),
      ],
    });
    await expect(getTaskChangeHistory(1, other.id!, 1)).resolves.toMatchObject({
      data: [expect.objectContaining({ target: String(other.id) })],
    });
    localStorage.setItem(STORAGE_KEYS.workspaceId, "2");
    await expect(getTaskChangeHistory(2, task.id!, 1)).resolves.toMatchObject({ data: [] });
  } finally {
    if (previous == null) localStorage.removeItem(STORAGE_KEYS.workspaceId);
    else localStorage.setItem(STORAGE_KEYS.workspaceId, previous);
  }
});
