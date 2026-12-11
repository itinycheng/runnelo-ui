import { faker } from "@faker-js/faker";
import { delay, http, type RequestHandler } from "msw";

import type { LegacyFlowRunDto, LegacyJobRunDto } from "@/api/legacy/contracts";
import { EXECUTION_STATUSES, type ExecutionStatus, JOB_TYPES, type JobType } from "@/constants/enums";
import { ipage, parsePageSize } from "@/mocks/lib/page";
import { fail, ok } from "@/mocks/lib/response";
import type { JobFlow, JobInfo } from "@/types/entities";
import type { FlowRun, FlowRunDetail, FlowRunGraph, JobRun } from "@/types/run";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

const sampleParams = () =>
  JSON.stringify(
    { parallelism: faker.number.int({ min: 1, max: 8 }), retry: faker.number.int({ min: 0, max: 3 }) },
    null,
    2,
  );

function logLines(n: number): string {
  return Array.from({ length: n }, () => `[${faker.date.recent().toISOString()}] ${faker.lorem.sentence()}`).join("\n");
}

const INFLIGHT_EXEC_STATUSES: ExecutionStatus[] = ["SUBMITTED", "RUNNING", "KILLING", "CREATED", "WAITING"];
const JAR_LIKE_TYPES: JobType[] = ["FLINK_SQL", "FLINK_JAR", "COMMON_JAR"];
const taskRunLogs = new Map<string, string>();

function timesForExec(status: ExecutionStatus): { startTime: string; endTime?: string | undefined; duration: number } {
  const start = faker.date.recent({ days: 14 });
  const inflight = INFLIGHT_EXEC_STATUSES.includes(status);
  const durationSec = faker.number.int({ min: 5, max: 7200 });
  return {
    startTime: start.toISOString(),
    endTime: inflight ? undefined : new Date(start.getTime() + durationSec * 1000).toISOString(),
    duration: inflight ? 0 : durationSec,
  };
}

function trackingForJobType(type: JobType): string | undefined {
  return JAR_LIKE_TYPES.includes(type) ? `http://flink-console.local/jobs/${faker.string.nanoid(10)}` : undefined;
}

function makeJobRun(
  flowRunId: string,
  type: JobType,
  status: ExecutionStatus,
  { startTime, endTime, duration }: Pick<JobRun, "startTime" | "endTime" | "duration">,
): JobRun {
  return {
    id: `jr-${faker.string.nanoid(6)}`,
    jobId: String(faker.number.int({ min: 10_000_000, max: 10_009_999 })),
    flowRunId,
    name: `${faker.word.verb()}-${faker.word.noun()}`,
    type,
    status,
    startTime,
    endTime,
    duration,
    params: sampleParams(),
    trackingUrl: trackingForJobType(type),
  };
}

function makeWorkflowJobRuns(flow: FlowRun, types: JobType[]): JobRun[] {
  const start = Date.parse(flow.startTime);
  const elapsed = flow.duration || Math.min(300, Math.max(0, (Date.now() - start) / 1000));
  const queued = flow.status === "SUBMITTED" || flow.status === "CREATED" || flow.status === "WAITING";
  const last = flow.status === "SUCCESS" ? types.length - 1 : queued ? 0 : Math.floor(types.length / 2);
  const step = elapsed / (last + 1);

  return types.map((type, index) => {
    if (index > last) return makeJobRun(flow.id, type, "WAITING", { startTime: "", duration: 0 });
    const ended = index < last || flow.endTime != null;
    return makeJobRun(flow.id, type, index < last ? "SUCCESS" : flow.status, {
      startTime: new Date(start + step * index * 1000).toISOString(),
      endTime: ended ? new Date(start + step * (index + 1) * 1000).toISOString() : undefined,
      duration: ended ? Math.round(step) : 0,
    });
  });
}

function toLegacyJobRun(run: JobRun): LegacyJobRunDto {
  return {
    id: run.id,
    jobId: run.jobId,
    flowRunId: run.flowRunId,
    name: run.name,
    type: run.type,
    status: run.status,
    submitTime: run.startTime,
    ...(run.endTime === undefined ? {} : { endTime: run.endTime }),
    duration: run.duration,
    params: run.params,
    backInfo: {
      ...(run.trackingUrl === undefined ? {} : { trackingUrl: run.trackingUrl }),
      stdMsg: taskRunLogs.get(run.id) ?? logLines(20),
    },
  };
}

function toLegacyFlowRun(run: FlowRunDetail): LegacyFlowRunDto {
  const vertexIds = new Map(run.nodes.map((node, index) => [node.id, index + 1]));
  return {
    id: run.id,
    flowId: run.flowId,
    name: run.name,
    userId: 1,
    type: run.type === "JOB_FLOW" ? "JOB_FLOW" : "JOB_LIST",
    status: run.status,
    startTime: run.startTime,
    ...(run.endTime === undefined ? {} : { endTime: run.endTime }),
    duration: run.duration,
    ...(run.tags === undefined ? {} : { tags: run.tags }),
    flow: {
      vertices: run.nodes.map((node, index) => ({
        id: index + 1,
        jobId: Number(node.jobId),
        jobRunId: Number(node.id),
        jobRunStatus: node.status,
      })),
      edges: run.graph.edges.flatMap((edge) => {
        const fromVId = vertexIds.get(edge.source);
        const toVId = vertexIds.get(edge.target);
        return fromVId !== undefined && toVId !== undefined ? [{ fromVId, toVId, expectStatus: "SUCCESS" }] : [];
      }),
      nodeLayouts: Object.fromEntries(
        run.graph.nodes.map((node, index) => [
          String(index + 1),
          { id: node.id, type: node.type, x: node.x, y: node.y },
        ]),
      ),
    },
  };
}

/** Build a flow run's DAG: a short chain of node runs with per-node status/position. */
function makeFlowRunGraph(nodes: JobRun[]): FlowRunGraph {
  const gNodes = nodes.map((n, i) => ({
    id: n.id,
    label: n.name,
    type: n.type,
    x: 80 + i * 180,
    y: 80 + (i % 2) * 110,
    status: n.status,
  }));
  const edges = gNodes.flatMap((node, index) => {
    const next = gNodes[index + 1];
    return next === undefined ? [] : [{ source: node.id, target: next.id }];
  });
  return { nodes: gNodes, edges };
}

/** Build a top-level flow run. `type === "JOB_FLOW"` yields a composite run with 3-5 nodes;
 * any `JobType` yields a single-task run with exactly 1 node (list `type` = that `JobType`). */
function makeFlowRun(
  type: JobType | "JOB_FLOW",
  flowId: string,
  status = faker.helpers.arrayElement(EXECUTION_STATUSES),
): FlowRunDetail {
  const isComposite = type === "JOB_FLOW";
  const id = `frun-${faker.string.nanoid(8)}`;
  const nodeTypes: JobType[] = isComposite
    ? Array.from({ length: faker.number.int({ min: 3, max: 5 }) }, () => faker.helpers.arrayElement(JOB_TYPES))
    : [type];
  const base: FlowRun = {
    id,
    flowId,
    name: isComposite
      ? `${faker.helpers.arrayElement(["日报汇总", "数据同步流程", "ETL Pipeline"])}-${String(faker.number.int({ min: 1, max: 99 }))}`
      : `${faker.word.verb()}-${faker.word.noun()}-task`,
    type,
    status,
    ...timesForExec(status),
    submitter: faker.internet.username(),
    tags: faker.helpers.arrayElements(["etl", "daily", "hourly", "critical", "adhoc"], { min: 0, max: 2 }),
  };
  const nodes = isComposite ? makeWorkflowJobRuns(base, nodeTypes) : [makeJobRun(id, type, status, base)];
  return { ...base, graph: makeFlowRunGraph(nodes), nodes };
}

// Shared flowIds so multiple runs (re-runs / history) point at the same flow definition.
const COMPOSITE_FLOW_IDS = Array.from({ length: 6 }, () => `flow-${faker.string.nanoid(6)}`);
const SINGLE_FLOW_IDS = Array.from({ length: 15 }, () => `flow-${faker.string.nanoid(6)}`);

const mockFlowRuns: Array<FlowRunDetail & { workspaceId?: string | null }> = [
  ...Array.from({ length: 12 }, (_, i) =>
    makeFlowRun(
      "JOB_FLOW",
      COMPOSITE_FLOW_IDS[i % COMPOSITE_FLOW_IDS.length] ?? "flow-composite",
      i === 0 ? "FAILURE" : undefined,
    ),
  ),
  ...Array.from({ length: 28 }, (_, i) =>
    makeFlowRun(faker.helpers.arrayElement(JOB_TYPES), SINGLE_FLOW_IDS[i % SINGLE_FLOW_IDS.length] ?? "flow-single"),
  ),
].sort((a, b) => b.startTime.localeCompare(a.startTime) || b.id.localeCompare(a.id));

let nextRunId = Date.now();

export function recordMockTaskRun(workspaceId: string | null, flow: JobFlow, task: JobInfo) {
  const flowRunId = String(++nextRunId);
  const startTime = new Date().toISOString();
  const job = {
    id: String(++nextRunId),
    jobId: String(task.id),
    flowRunId,
    name: task.name,
    type: task.type,
    status: "SUCCESS",
    startTime,
    endTime: startTime,
    duration: 1,
  } satisfies JobRun;
  taskRunLogs.set(job.id, `[${startTime}] ${task.name}: SUCCESS`);
  mockFlowRuns.unshift({
    ...job,
    id: flowRunId,
    flowId: String(flow.id),
    type: flow.type === "JOB_FLOW" ? flow.type : task.type,
    submitter: "mock",
    workspaceId,
    nodes: [job],
    graph: makeFlowRunGraph([job]),
  });
}

function runsInWorkspace(request: Request) {
  const workspaceId = request.headers.get("X-Workspace-Id");
  return mockFlowRuns.filter((run) => run.workspaceId === undefined || run.workspaceId === workspaceId);
}

/** `statuses` (CSV bucket match) takes precedence over the single `status` literal when both are present. */
function matchesStatus(r: FlowRun, status?: string | null, statuses?: string | null): boolean {
  if (isNonEmptyString(statuses)) return statuses.split(",").filter(Boolean).includes(r.status);
  return !isNonEmptyString(status) || r.status === status;
}

function matchesFlowRunFilters(
  r: FlowRun,
  f: {
    name?: string | undefined;
    status?: string | null;
    statuses?: string | null;
    type?: string | null;
    flowId?: string | null;
    from?: string | null;
    to?: string | null;
  },
): boolean {
  const nameMatch = !isNonEmptyString(f.name) || r.name.toLowerCase().includes(f.name);
  const statusMatch = matchesStatus(r, f.status, f.statuses);
  const typeMatch = !isNonEmptyString(f.type) || r.type === f.type;
  const flowIdMatch = !isNonEmptyString(f.flowId) || r.flowId === f.flowId;
  const fromMatch = !isNonEmptyString(f.from) || r.startTime >= f.from;
  const toMatch = !isNonEmptyString(f.to) || r.startTime <= f.to;

  return nameMatch && statusMatch && typeMatch && flowIdMatch && fromMatch && toMatch;
}

export const runHandlers: RequestHandler[] = [
  http.get("/api/jobFlowRun/page", async ({ request }) => {
    await delay(200);
    const url = new URL(request.url);
    const { page, size } = parsePageSize(url);
    const p = url.searchParams;
    const filters = {
      name: p.get("name")?.toLowerCase(),
      status: p.get("status"),
      statuses: null,
      type: null,
      flowId: null,
      from: p.get("startTime"),
      to: p.get("endTime"),
    };
    const filtered = runsInWorkspace(request).filter((r) => matchesFlowRunFilters(r, filters));
    return ok(ipage(filtered.map(toLegacyFlowRun), page, size));
  }),

  http.get("/api/jobFlowRun/get/:id", async ({ params, request }) => {
    await delay(200);
    const r = runsInWorkspace(request).find((x) => x.id === (params as { id: string }).id);
    return r ? ok(toLegacyFlowRun(r)) : fail(1404, "运行不存在");
  }),

  http.get("/api/jobFlowRun/kill/:id", async ({ params, request }) => {
    await delay(200);
    const r = runsInWorkspace(request).find((x) => x.id === (params as { id: string }).id);
    if (!r) return fail(1404, "运行不存在");
    const endedAt = Date.now();
    r.status = "KILLED";
    r.endTime = new Date(endedAt).toISOString();
    r.duration = Math.max(1, Math.round((endedAt - Date.parse(r.startTime)) / 1000));
    for (const task of r.nodes) {
      if (task.startTime && INFLIGHT_EXEC_STATUSES.includes(task.status)) {
        task.status = "KILLED";
        task.endTime = r.endTime;
        task.duration = Math.max(1, Math.round((endedAt - Date.parse(task.startTime)) / 1000));
      }
    }
    return ok(r.id);
  }),

  http.get("/api/jobRun/page", async ({ request }) => {
    await delay(150);
    const url = new URL(request.url);
    const { page, size } = parsePageSize(url);
    const flowRunId = url.searchParams.get("flowRunId");
    const jobId = url.searchParams.get("jobId");
    const jobs = runsInWorkspace(request)
      .filter((run) => !isNonEmptyString(flowRunId) || run.id === flowRunId)
      .flatMap((run) => run.nodes)
      .filter((job) => !isNonEmptyString(jobId) || job.jobId === jobId);
    if (url.searchParams.get("sort") === "-id") {
      jobs.sort((a, b) => Number(b.id) - Number(a.id) || b.startTime.localeCompare(a.startTime));
    }
    return ok(ipage(jobs.map(toLegacyJobRun), page, size));
  }),

  http.get("/api/jobRun/get/:id", async ({ params, request }) => {
    await delay(150);
    const id = (params as { id: string }).id;
    const job = runsInWorkspace(request)
      .flatMap((run) => run.nodes)
      .find((node) => node.id === id);
    return job ? ok(toLegacyJobRun(job)) : fail(1404, "任务实例不存在");
  }),
];
