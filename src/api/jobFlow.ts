import type { AxiosRequestConfig } from "axios";

import { definitionRef, DEFINITIONS_ROOT_NAME, folderIdFromNodeId, getFolderPath, getJobInfosByIds } from "@/api/job";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import type { ExecutionConfig, JobFlow, JobFlowDag, JobInfo } from "@/types/entities";
import type { FlowGraph } from "@/types/flow";
import { isRecord } from "@/utils/isRecord";
import { http } from "@/utils/request";

function isFlowGraph(flow: JobFlow["flow"]): flow is FlowGraph {
  return !!flow && "nodes" in flow;
}

function legacyToFlowGraph(flow: JobFlowDag | undefined, jobs: JobInfo[]): FlowGraph {
  if (!flow) return { nodes: [], edges: [] };
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  return {
    nodes: flow.vertices.map((vertex, index) => {
      const job = jobsById.get(vertex.jobId);
      const layout = flow.nodeLayouts?.[vertex.id] ?? {
        id: String(vertex.id),
        type: "taskNode",
        x: 80 + index * 180,
        y: 80,
      };
      return {
        id: String(vertex.id),
        jobId: vertex.jobId,
        precondition: vertex.precondition,
        layoutId: layout.id,
        layoutType: layout.type,
        taskType: job?.type ?? "SHELL",
        label: job?.name ?? `Job ${String(vertex.jobId)}`,
        description: job?.description,
        config: isRecord(job?.config) ? job.config : undefined,
        subject: job?.subject,
        x: layout.x,
        y: layout.y,
      };
    }),
    edges: flow.edges.map((edge, index) => ({
      id: flow.edgeLayouts?.[index]?.id ?? `edge-${String(edge.fromVId)}-${String(edge.toVId)}`,
      source: String(edge.fromVId),
      target: String(edge.toVId),
      status: edge.expectStatus === "FAILURE" ? "failure" : "success",
      expectedStatus: edge.expectStatus,
    })),
  };
}

function flowGraphToLegacy(flow: FlowGraph): JobFlowDag {
  const ids = mapVertexIds(flow.nodes.map((node) => node.id));
  const vertexId = (nodeId: string) => {
    const id = ids.get(nodeId);
    if (id === undefined) throw new Error(`Unknown canvas node "${nodeId}"`);
    return id;
  };
  return {
    vertices: flow.nodes.map((node) => {
      const jobId = node.jobId;
      if (typeof jobId !== "number" || !Number.isSafeInteger(jobId) || jobId <= 0) {
        throw new Error(`Task "${node.label}" has no saved definition`);
      }
      return { id: vertexId(node.id), jobId, precondition: node.precondition ?? "ALL_MATCHED" };
    }),
    edges: flow.edges.map((edge) => ({
      fromVId: vertexId(edge.source),
      toVId: vertexId(edge.target),
      expectStatus: edge.expectedStatus ?? (edge.status.toUpperCase() === "FAILURE" ? "FAILURE" : "SUCCESS"),
    })),
    nodeLayouts: Object.fromEntries(
      flow.nodes.map((node) => [
        vertexId(node.id),
        { id: node.layoutId ?? node.id, type: node.layoutType ?? "taskNode", x: node.x, y: node.y },
      ]),
    ),
    edgeLayouts: Object.fromEntries(flow.edges.map((edge, index) => [index, { id: edge.id }])),
  };
}

function mapVertexIds(nodeIds: string[]): Map<string, number> {
  const ids = new Map<string, number>();
  const used = new Set<number>();
  for (const key of nodeIds) {
    const id = Number(key);
    if (Number.isSafeInteger(id) && id > 0 && !used.has(id)) {
      ids.set(key, id);
      used.add(id);
    }
  }
  let next = 1;
  for (const key of nodeIds) {
    if (ids.has(key)) continue;
    while (used.has(next)) next++;
    ids.set(key, next++);
  }
  return ids;
}

/** Fetch a workflow definition by id. */
export function getJobFlow(
  id: string | number,
  options?: Pick<AxiosRequestConfig, "suppressErrorToast">,
): Promise<JobFlow> {
  return http.get<JobFlow>(`/jobFlow/get/${String(definitionRef(id))}`, options);
}

export async function getWorkflowCanvas(
  id: string | number,
): Promise<{ type: JobFlow["type"]; graph: FlowGraph; folderPath: string[] }> {
  const jobFlow: JobFlow & { mockFolderPath?: string[] } = await getJobFlow(id);
  const folderPath = USE_MOCK_DEFINITION_GROUPS
    ? (jobFlow.mockFolderPath ?? [])
    : [DEFINITIONS_ROOT_NAME, ...(await getFolderPath(jobFlow.folderId))];
  if (isFlowGraph(jobFlow.flow)) return { type: jobFlow.type, graph: jobFlow.flow, folderPath };
  const jobIds = jobFlow.flow?.vertices.map((vertex) => vertex.jobId) ?? [];
  const graph = legacyToFlowGraph(jobFlow.flow, await getJobInfosByIds(jobIds));
  return { type: jobFlow.type, graph, folderPath };
}

/** Create a workflow; the backend returns the new id (not the entity). */
export function createJobFlow(data: JobFlow, groupId?: string): Promise<number> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<number>("/jobFlow/create", { ...data, groupId });
  const folderId = folderIdFromNodeId(groupId);
  return http.post<number>("/jobFlow/create", folderId == null ? data : { ...data, folderId });
}

export async function getJobFlowTypes(): Promise<string[]> {
  const types = await http.get<unknown>("/attr/enums", {
    params: { className: "JobFlowType" },
    suppressErrorToast: true,
  });
  if (
    !Array.isArray(types) ||
    !types.every(
      (type): type is { name: string } =>
        isRecord(type) && typeof type["name"] === "string" && type["name"].trim() !== "",
    )
  ) {
    throw new Error("Invalid job flow types from /attr/enums");
  }
  return types.map(({ name }) => name);
}

/** Update a workflow's settings; returns its id. */
export function updateJobFlow(data: Partial<JobFlow>): Promise<number> {
  return http.post<number>("/jobFlow/update", data);
}

/** Duplicate a workflow; returns the new id. */
export function copyJobFlow(id: string | number): Promise<number> {
  return http.get<number>(`/jobFlow/copy/${String(definitionRef(id))}`);
}

/** Persist graph membership, layout, and edges through the legacy graph endpoint. */
export async function updateFlowGraph(id: string | number, flow: FlowGraph): Promise<number> {
  return http.post<number>("/jobFlow/updateFlow", { id: definitionRef(id), flow: flowGraphToLegacy(flow) });
}

/** Start scheduling (ONLINE → SCHEDULING). */
export function startSchedule(id: string | number): Promise<number> {
  return http.get<number>(`/jobFlow/schedule/start/${String(definitionRef(id))}`);
}

/** Stop scheduling (SCHEDULING → ONLINE). */
export function stopSchedule(id: string | number): Promise<number> {
  return http.get<number>(`/jobFlow/schedule/stop/${String(definitionRef(id))}`);
}

/** Trigger one immediate flow run; returns the flow-run id. Optional config overrides (e.g. backfill scheduleTime). */
export function runFlowOnce(id: string | number, config?: ExecutionConfig): Promise<number> {
  return http.post<number>(`/jobFlow/schedule/runOnce/${String(definitionRef(id))}`, config ?? {});
}

/** Preview the next trigger times using the backend's actual Quartz parser. */
export function previewCron(cron: string): Promise<string[]> {
  return http.get<string[]>("/quartz/parseExpr", { params: { cron }, suppressErrorToast: true });
}
