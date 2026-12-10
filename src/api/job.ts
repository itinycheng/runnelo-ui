import { http } from "@/utils/request";
import type { JobTreeNode } from "@/types/job";
import type { JobInfo, JobFlow } from "@/types/entities";
import type { IPage } from "@/types/common";
import type { ExecutionStatus } from "@/constants/enums";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

export const LEGACY_DEFINITIONS_ROOT_ID = "legacy:definitions";
export const LEGACY_DEFINITIONS_ROOT_NAME = "Definitions";
const LEGACY_DEFINITION_LIMIT = 1_000;

interface LegacyJobDetailsDto extends JobInfo {
  jobRunStatus?: ExecutionStatus;
}

function definitionId(kind: "job" | "flow", id: string | number): string {
  return `${kind}:${String(id)}`;
}

export function definitionRef(id: string | number): string | number {
  const value = String(id);
  const separator = value.indexOf(":");
  return separator < 0 ? id : value.slice(separator + 1);
}

function runStatus(status?: ExecutionStatus): JobTreeNode["status"] {
  if (status === "SUCCESS") return "success";
  if (["FAILURE", "ERROR", "ABNORMAL", "NOT_EXIST", "EXPECTED_FAILURE"].includes(status ?? "")) return "failed";
  if (["SUBMITTED", "RUNNING", "KILLING"].includes(status ?? "")) return "running";
  if (status === "KILLED") return "stopped";
  return "pending";
}

function flowNode(flow: JobFlow): JobTreeNode {
  if (flow.id == null) throw new Error("Missing flow definition ID");
  return {
    id: definitionId("flow", flow.id),
    refId: flow.id,
    pid: LEGACY_DEFINITIONS_ROOT_ID,
    name: flow.name,
    kind: "workflow",
    lifecycleStatus: flow.status,
    tags: flow.tags,
  };
}

function jobNode(job: JobInfo): JobTreeNode {
  if (job.id == null) throw new Error("Missing job definition ID");
  return {
    id: definitionId("job", job.id),
    refId: job.id,
    pid: LEGACY_DEFINITIONS_ROOT_ID,
    name: job.name,
    kind: "task",
    jobType: job.type,
    lifecycleStatus: job.status,
  };
}

async function listDefinitions(keyword?: string, includeJobRuns = false): Promise<JobTreeNode[]> {
  const params = { name: isNonEmptyString(keyword) ? keyword : undefined };
  const [flows, jobs] = await Promise.all([
    allLegacyPages<JobFlow>("/jobFlow/page", params),
    allLegacyPages<LegacyJobDetailsDto>("/jobInfo/page", { ...params, includeJobRuns: includeJobRuns || undefined }),
  ]);
  const tasks = jobs.map((job) => ({
    ...jobNode(job),
    status: includeJobRuns ? runStatus(job.jobRunStatus) : undefined,
  }));
  return [...flows.map(flowNode), ...tasks].filter((node) => node.lifecycleStatus !== "DELETE");
}

async function allLegacyPages<T>(path: string, extraParams: Record<string, unknown> = {}): Promise<T[]> {
  const params = { ...extraParams, size: LEGACY_DEFINITION_LIMIT, sort: "-id" };
  const first = await http.get<IPage<T>>(path, { params: { ...params, page: 1 } });
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, first.pages - 1) }, (_, index) =>
      http.get<IPage<T>>(path, { params: { ...params, page: index + 2 } }),
    ),
  );
  return [first, ...remaining].flatMap((page) => page.records);
}

export async function getDeletedDefinitions(): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<JobTreeNode[]>("/jobTree/trash");
  const [flows, jobs] = await Promise.all([
    allLegacyPages<JobFlow>("/jobFlow/page"),
    allLegacyPages<JobInfo>("/jobInfo/page"),
  ]);
  return [...flows.map(flowNode), ...jobs.map(jobNode)].filter((node) => node.lifecycleStatus === "DELETE");
}

function root(children?: JobTreeNode[]): JobTreeNode {
  return {
    id: LEGACY_DEFINITIONS_ROOT_ID,
    name: LEGACY_DEFINITIONS_ROOT_NAME,
    kind: "group",
    pid: "",
    children,
    childCount: children?.length,
  };
}

/** 获取顶层分组（不含子节点） */
export function getJobGroups(): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<JobTreeNode[]>("/jobTree/roots");
  return Promise.resolve([root()]);
}

/** 获取指定分组下的直接成员（子分组 + 叶子节点） */
export function getJobsByGroup(groupId: string): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<JobTreeNode[]>("/jobTree/children", { params: { groupId } });
  return groupId === LEGACY_DEFINITIONS_ROOT_ID ? listDefinitions() : Promise.resolve([]);
}

/** 搜索 Job（服务端，跨所有分组）。数组参数拼成逗号串，避免 axios 默认的 `key[]=` 序列化。 */
export function searchJobs(params: {
  keyword?: string;
  types?: string[];
  statuses?: string[] | undefined;
}): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) {
    return http.get<JobTreeNode[]>("/jobTree/search", {
      params: {
        keyword: isNonEmptyString(params.keyword) ? params.keyword : undefined,
        types: params.types != null && params.types.length > 0 ? params.types.join(",") : undefined,
        statuses: params.statuses != null && params.statuses.length > 0 ? params.statuses.join(",") : undefined,
      },
    });
  }
  const selectedStatuses = new Set(params.statuses ?? []);
  return listDefinitions(params.keyword, selectedStatuses.size > 0).then((nodes) => {
    const selectedTypes = new Set(params.types ?? []);
    const filtered = nodes.filter((node) => {
      const typeMatch =
        selectedTypes.size === 0 ||
        (node.kind === "workflow" && selectedTypes.has("workflow")) ||
        (node.jobType !== undefined && selectedTypes.has(node.jobType));
      return (
        typeMatch && (selectedStatuses.size === 0 || (node.status !== undefined && selectedStatuses.has(node.status)))
      );
    });
    return filtered.length ? [root(filtered)] : [];
  });
}

// ---- Group writes (create/rename/delete) ----

export function createJobGroup(p: { name: string; pid?: string }): Promise<string> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<string>("/jobGroup/create", p);
  return Promise.reject(new Error(`The legacy backend does not support definition groups (${p.name}).`));
}

export function renameJobGroup(p: { id: string; name: string }): Promise<string> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<string>("/jobGroup/update", p);
  return Promise.reject(new Error(`The legacy backend does not support renaming definition groups (${p.id}).`));
}

export function deleteJobGroup(id: string): Promise<boolean> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<boolean>(`/jobGroup/delete/${id}`);
  return Promise.reject(new Error(`The legacy backend does not support deleting definition groups (${id}).`));
}

// ---- Definition lifecycle (Task & Workflow nodes) ----

export function renameTreeNode(p: { id: string; name: string }): Promise<string> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<string>("/jobTree/rename", p);
  const id = definitionRef(p.id);
  if (p.id.startsWith("flow:")) {
    return http
      .get<JobFlow>(`/jobFlow/get/${String(id)}`)
      .then((flow) => http.post<number>("/jobFlow/update", { ...flow, name: p.name }).then(() => p.id));
  }
  return http
    .get<JobInfo>(`/jobInfo/get/${String(id)}`)
    .then((job) => http.post<JobInfo>("/jobInfo/update", { ...job, name: p.name }).then(() => p.id));
}

export function deleteTreeNode(id: string): Promise<boolean> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<boolean>(`/jobTree/delete/${id}`);
  const ref = definitionRef(id);
  if (id.startsWith("flow:")) {
    return http
      .get<JobFlow>(`/jobFlow/get/${String(ref)}`)
      .then((flow) => http.post<number>("/jobFlow/update", { ...flow, status: "DELETE" }).then(() => true));
  }
  return http
    .get<JobInfo>(`/jobInfo/get/${String(ref)}`)
    .then((job) => http.post<JobInfo>("/jobInfo/update", { ...job, status: "DELETE" }).then(() => true));
}

export function restoreTreeNode(id: string): Promise<void> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<JobTreeNode>("/jobTree/restore", { id }).then(() => undefined);
  const ref = definitionRef(id);
  if (id.startsWith("flow:")) {
    return http
      .get<JobFlow>(`/jobFlow/get/${String(ref)}`)
      .then((flow) => http.post<number>("/jobFlow/update", { ...flow, status: "OFFLINE" }).then(() => undefined));
  }
  return http
    .get<JobInfo>(`/jobInfo/get/${String(ref)}`)
    .then((job) => http.post<JobInfo>("/jobInfo/update", { ...job, status: "OFFLINE" }).then(() => undefined));
}

export function updateJobTags(id: string, tags: string[]): Promise<JobTreeNode> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<JobTreeNode>("/jobTree/tags", { id, tags });
  const ref = definitionRef(id);
  return http
    .get<JobFlow>(`/jobFlow/get/${String(ref)}`)
    .then((flow) => http.post<number>("/jobFlow/update", { ...flow, tags }).then(() => ({ ...flowNode(flow), tags })));
}

// ---- JobInfo (backend-shaped task entity) ----

export function getJobInfo(id: string | number): Promise<JobInfo> {
  return http.get<JobInfo>(`/jobInfo/get/${String(definitionRef(id))}`);
}

export function createJobInfo(data: JobInfo, groupId?: string): Promise<JobInfo> {
  return http.post<JobInfo>("/jobInfo/create", USE_MOCK_DEFINITION_GROUPS ? { ...data, groupId } : data);
}

export function updateJobInfo(data: JobInfo): Promise<JobInfo> {
  return http.post<JobInfo>("/jobInfo/update", data);
}

export function getJobInfosByIds(ids: number[]): Promise<JobInfo[]> {
  return ids.length ? http.post<JobInfo[]>("/jobInfo/getByIds", ids) : Promise.resolve([]);
}

/** All task definitions owned by a workflow, including tasks not yet placed in its DAG. */
export function listJobsForFlow(flowId: string | number, signal?: AbortSignal): Promise<JobInfo[]> {
  return http.get<JobInfo[]>("/jobInfo/list", {
    params: { flowId: definitionRef(flowId) },
    ...(signal === undefined ? {} : { signal }),
    suppressErrorToast: !!signal,
  });
}
