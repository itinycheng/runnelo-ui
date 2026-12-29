import { delay, http as mswHttp, type RequestHandler } from "msw";

import { isRunnableFlowStatus } from "@/constants/enums";
import { jobGroupStore, jobTreeStore, nextDefinitionRef, recordPlacement } from "@/mocks/data/jobTree";
import { ensureMockJobsForFlow, findStoredMockJobInfo } from "@/mocks/handlers/job";
import { recordMockTaskRun } from "@/mocks/handlers/run";
import { ipage, parsePageSize } from "@/mocks/lib/page";
import { fail, ok } from "@/mocks/lib/response";
import type { JobFlow, JobFlowDag } from "@/types/entities";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

// In-memory store, mirrors the backend /jobFlow endpoints for mock-only dev.
const store = new Map<number, JobFlow>();

function numId(idParam: string | readonly string[] | undefined): number {
  return Number(idParam);
}

function workflowFolderPath(id: number): string[] {
  const workflow = [...jobTreeStore.values()].find((node) => node.kind === "workflow" && node.refId === id);
  const path: string[] = [];
  for (let folder = jobGroupStore.get(workflow?.pid ?? ""); folder; folder = jobGroupStore.get(folder.pid)) {
    path.unshift(folder.name);
  }
  return path;
}

/** Get-or-synthesize a stored flow so subsequent updates/reopens see the same object. */
function isSeededWorkflow(id: number): boolean {
  return [...jobTreeStore.values()].some((node) => node.id.startsWith("wf-") && node.refId === id);
}

function demoDag(flowId: number): JobFlowDag {
  const jobs = ensureMockJobsForFlow(flowId);
  return {
    vertices: jobs.map((job, index) => ({ id: index + 1, jobId: job.id, precondition: "ALL_MATCHED" })),
    edges: jobs.slice(1).map((_, index) => ({
      fromVId: index + 1,
      toVId: index + 2,
      expectStatus: "SUCCESS",
    })),
    nodeLayouts: Object.fromEntries(
      jobs.map((_, index) => [index + 1, { id: String(index + 1), type: "taskNode", x: 120 + index * 240, y: 120 }]),
    ),
    edgeLayouts: Object.fromEntries(
      jobs.slice(1).map((_, index) => [index, { id: `edge-${String(index + 1)}-${String(index + 2)}` }]),
    ),
  };
}

function ensureFlow(id: number, includeDemoGraph = false): JobFlow {
  let flow = store.get(id);
  if (!flow) {
    flow = defaultFlow(id);
    store.set(id, flow);
  }
  const node = [...jobTreeStore.values()].find((item) => item.kind === "workflow" && item.refId === id);
  if (node?.lifecycleStatus) flow.status = node.lifecycleStatus;
  if (includeDemoGraph && flow.flow == null && isSeededWorkflow(id)) {
    flow.flow = demoDag(id);
  }
  return flow;
}

function defaultFlow(id: number): JobFlow {
  const node = [...jobTreeStore.values()].find((item) => item.kind === "workflow" && item.refId === id);
  return {
    id,
    name: `flow-${String(id)}`,
    type: "JOB_FLOW",
    status: node?.lifecycleStatus ?? "ONLINE",
    config: { parallelism: 1 },
    timeout: { enable: false },
  };
}

function allFlows(): JobFlow[] {
  const seeded = [...jobTreeStore.values()]
    .filter((node) => node.kind === "workflow")
    .map((node) => ({ ...ensureFlow(node.refId ?? numId(node.id)), name: node.name }));
  const seededIds = new Set(seeded.map((flow) => flow.id));
  return [...seeded, ...[...store.values()].filter((flow) => !seededIds.has(flow.id))];
}

function runSelectedMockTask(workspaceId: string | null, flowId: number, startJobId?: number) {
  if (startJobId == null) {
    return fail(1001, "任务未保存到工作流");
  }
  const flow = ensureFlow(flowId, true);
  if (!isRunnableFlowStatus(flow.status)) {
    return fail(1001, "工作流未上线");
  }
  const jobId =
    flow.flow && "vertices" in flow.flow
      ? flow.flow.vertices.find((vertex) => vertex.id === startJobId)?.jobId
      : undefined;
  const job = jobId == null ? undefined : findStoredMockJobInfo(jobId);
  if (!job || job.flowId !== flowId) return fail(1001, "任务未保存到工作流");
  if (job.status === "OFFLINE" || job.status === "DELETE") return fail(1001, "任务未上线");
  recordMockTaskRun(workspaceId, flow, job);
  return ok(flowId);
}

export const jobFlowHandlers: RequestHandler[] = [
  mswHttp.get("/api/attr/enums", ({ request }) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("className") !== "JobFlowType") return fail(1001, "Unsupported enum");
    return ok(["JOB_FLOW", "FLINK"].map((name) => ({ name })));
  }),

  mswHttp.get("/api/jobFlow/page", async ({ request }) => {
    await delay(100);
    const url = new URL(request.url);
    const { page, size } = parsePageSize(url);
    const name = url.searchParams.get("name")?.toLowerCase();
    const rows = allFlows().filter((flow) => !isNonEmptyString(name) || flow.name.toLowerCase().includes(name));
    return ok(ipage(rows, page, size));
  }),

  mswHttp.get("/api/jobFlow/idNameMapList", async ({ request }) => {
    await delay(100);
    const name = new URL(request.url).searchParams.get("name")?.toLowerCase();
    return ok(
      allFlows()
        .filter(
          (flow) => flow.status !== "DELETE" && (!isNonEmptyString(name) || flow.name.toLowerCase().includes(name)),
        )
        .map(({ id, name: flowName }) => ({ id, name: flowName })),
    );
  }),

  mswHttp.post("/api/jobFlow/create", async ({ request }) => {
    await delay(200);
    const { groupId, ...body } = (await request.json()) as JobFlow & { groupId?: string };
    if (isNonEmptyString(groupId) && !jobGroupStore.has(groupId)) return fail(1003, "分组不存在");
    const id = nextDefinitionRef();
    store.set(id, { ...body, id, status: "OFFLINE" });
    if (isNonEmptyString(groupId)) {
      recordPlacement({
        id: `flow:${String(id)}`,
        name: body.name,
        kind: "workflow",
        refId: id,
        pid: groupId,
        status: "pending",
        lifecycleStatus: "OFFLINE",
        tags: [],
      });
    }
    return ok(id, { status: 201 });
  }),

  mswHttp.post("/api/jobFlow/update", async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as JobFlow;
    const id = body.id;
    if (id == null) return fail(1001, "工作流 ID 必须是数字");
    store.set(id, { ...(store.get(id) ?? {}), ...body });
    const node = [...jobTreeStore.values()].find((item) => item.kind === "workflow" && item.refId === id);
    if (node && body.status) node.lifecycleStatus = body.status;
    return ok(id);
  }),

  mswHttp.get("/api/jobFlow/get/:id", async ({ params }) => {
    await delay(150);
    const id = numId(params["id"]);
    return Number.isFinite(id)
      ? ok({ ...ensureFlow(id, true), mockFolderPath: workflowFolderPath(id) })
      : fail(1001, "工作流 ID 必须是数字");
  }),

  mswHttp.get("/api/jobFlow/copy/:id", async ({ params }) => {
    await delay(200);
    const src = ensureFlow(numId(params["id"]), true);
    const id = nextDefinitionRef();
    store.set(id, { ...src, id, name: `${src.name}-copy`, status: "OFFLINE" });
    return ok(id);
  }),

  mswHttp.get("/api/jobFlow/schedule/start/:id", async ({ params }) => {
    await delay(150);
    const flow = ensureFlow(numId(params["id"]));
    flow.status = "SCHEDULING";
    const node = [...jobTreeStore.values()].find((item) => item.kind === "workflow" && item.refId === flow.id);
    if (node) node.lifecycleStatus = "SCHEDULING";
    return ok(flow.id);
  }),

  mswHttp.get("/api/jobFlow/schedule/stop/:id", async ({ params }) => {
    await delay(150);
    const flow = ensureFlow(numId(params["id"]));
    flow.status = "ONLINE";
    const node = [...jobTreeStore.values()].find((item) => item.kind === "workflow" && item.refId === flow.id);
    if (node) node.lifecycleStatus = "ONLINE";
    return ok(flow.id);
  }),

  mswHttp.post("/api/jobFlow/schedule/runOnce/:id", async ({ params, request }) => {
    await delay(200);
    const flowId = numId(params["id"]);
    const payload = await request.text();
    const body = (payload ? JSON.parse(payload) : null) as {
      config?: { strategy?: string; startJobId?: number };
    } | null;
    if (body?.config?.strategy === "ONLY_CUR_JOB") {
      return runSelectedMockTask(request.headers.get("X-Workspace-Id"), flowId, body.config.startJobId);
    }
    if (!isRunnableFlowStatus(ensureFlow(flowId).status)) return fail(1001, "工作流未上线");
    return ok(nextDefinitionRef()); // fake flowRunId
  }),

  mswHttp.post("/api/jobFlow/updateFlow", async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as { id: string | number; flow: unknown };
    const flow = ensureFlow(numId(String(body.id)));
    // New-UI FlowGraph stored on the flow's `flow` field (backend accepts both shapes).
    (flow as { flow?: unknown }).flow = body.flow;
    return ok(flow.id);
  }),

  mswHttp.get("/api/quartz/parseExpr", async ({ request }) => {
    await delay(100);
    const cron = new URL(request.url).searchParams.get("cron") ?? "";
    if (cron.split(/\s+/).length < 6) return fail(1001, "Invalid cron expression");
    return ok(["2026-09-28 00:00:00", "2026-09-29 00:00:00"]);
  }),
];
