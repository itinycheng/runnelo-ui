import { isCancel } from "axios";

import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import type { ExecutionStatus } from "@/constants/enums";
import type { IPage } from "@/types/common";
import type { JobFlow, JobInfo } from "@/types/entities";
import type { JobTreeNode } from "@/types/job";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { http } from "@/utils/request";

export const LEGACY_DEFINITIONS_ROOT_ID = "legacy:definitions";
export const LEGACY_DEFINITIONS_ROOT_NAME = "Definitions";
const LEGACY_DEFINITION_LIMIT = 1_000;
/** Backend folder id 0 is the Explorer root. */
const FOLDER_ROOT_ID = 0;
/** UI group node id prefix; group nodes keep the numeric folder id in `refId`. */
const FOLDER_NODE_PREFIX = "group:";

interface LegacyJobDetailsDto extends JobInfo {
  jobRunStatus?: ExecutionStatus;
}

interface FolderDto {
  id: number;
  name: string;
  parentId: number;
  status?: string;
}

interface FolderChildrenDto {
  folders: FolderDto[];
  flows: JobFlow[];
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

function flowNode(flow: JobFlow, pid: string = LEGACY_DEFINITIONS_ROOT_ID): JobTreeNode {
  if (flow.id == null) throw new Error("Missing flow definition ID");
  return {
    id: definitionId("flow", flow.id),
    refId: flow.id,
    pid,
    name: flow.name,
    kind: "workflow",
    lifecycleStatus: flow.status,
    tags: flow.tags,
  };
}

function jobNode(job: JobInfo, pid: string = LEGACY_DEFINITIONS_ROOT_ID): JobTreeNode {
  if (job.id == null) throw new Error("Missing job definition ID");
  return {
    id: definitionId("job", job.id),
    refId: job.id,
    pid,
    name: job.name,
    kind: "task",
    jobType: job.type,
    lifecycleStatus: job.status,
  };
}

function folderNodeId(folderId: number): string {
  return `${FOLDER_NODE_PREFIX}${String(folderId)}`;
}

/** Map a UI group node id to the backend folder id; the Definitions root maps to folder 0. */
export function folderIdFromNodeId(nodeId?: string): number | undefined {
  if (!isNonEmptyString(nodeId)) return undefined;
  if (nodeId === LEGACY_DEFINITIONS_ROOT_ID) return FOLDER_ROOT_ID;
  if (!nodeId.startsWith(FOLDER_NODE_PREFIX)) return undefined;
  const folderId = Number(nodeId.slice(FOLDER_NODE_PREFIX.length));
  return Number.isInteger(folderId) ? folderId : undefined;
}

function folderNode(folder: FolderDto): JobTreeNode {
  return {
    id: folderNodeId(folder.id),
    refId: folder.id,
    pid: folder.parentId === FOLDER_ROOT_ID ? "" : folderNodeId(folder.parentId),
    name: folder.name,
    kind: "group",
  };
}

/** Folder names from the root down to `folderId`; empty for the root folder. */
export async function getFolderPath(folderId?: number): Promise<string[]> {
  if (folderId == null || folderId === FOLDER_ROOT_ID) return [];
  const names: string[] = [];
  let current = folderId;
  try {
    // Folder depth is small; the cap only guards against a cyclic or corrupt hierarchy.
    for (let depth = 0; current !== FOLDER_ROOT_ID && depth < 16; depth += 1) {
      const folder: FolderDto = await http.get<FolderDto>(`/job-folders/${String(current)}`);
      names.unshift(folder.name);
      current = folder.parentId;
    }
  } catch (error) {
    if (isCancel(error)) throw error;
    // The breadcrumb is optional; never block opening a workflow on it.
  }
  return names;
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
  return [...flows.map((flow) => flowNode(flow)), ...tasks].filter((node) => node.lifecycleStatus !== "DELETE");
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
  // The backend excludes DELETE rows unless a status is requested, so filtering the
  // full page client-side would always return an empty trash.
  const deletedOnly = { status: "DELETE" };
  const [flows, jobs, folders] = await Promise.all([
    allLegacyPages<JobFlow>("/jobFlow/page", deletedOnly),
    allLegacyPages<JobInfo>("/jobInfo/page", deletedOnly),
    http.get<FolderDto[]>("/job-folders/deleted").catch(() => [] as FolderDto[]),
  ]);
  return [
    ...folders.map(folderNode),
    ...flows.map((flow) => flowNode(flow)),
    ...jobs.map((job) => jobNode(job)),
  ].filter((node) => node.kind === "group" || node.lifecycleStatus === "DELETE");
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

/** List top-level folders alongside the virtual group for unfiled definitions. */
export async function getJobGroups(): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<JobTreeNode[]>("/jobTree/roots");
  try {
    const folders = await http.get<FolderDto[]>("/job-folders", { suppressErrorToast: true });
    return [root(), ...folders.map(folderNode)];
  } catch (error) {
    if (isCancel(error)) throw error;
    return [root()];
  }
}

/** 获取指定分组下的直接成员（子分组 + 叶子节点） */
export async function getJobsByGroup(groupId: string): Promise<JobTreeNode[]> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<JobTreeNode[]>("/jobTree/children", { params: { groupId } });
  if (groupId === LEGACY_DEFINITIONS_ROOT_ID) {
    // The virtual group holds root workflows and legacy tasks, which have no folder column.
    try {
      const [children, tasks] = await Promise.all([
        http.get<FolderChildrenDto>("/job-folders/children"),
        allLegacyPages<JobInfo>("/jobInfo/page"),
      ]);
      return [
        ...children.flows.map((flow) => flowNode(flow)),
        // The deployed backend already excludes DELETE rows; keep the mock adapter honest too.
        ...tasks.map((job) => jobNode(job)).filter((node) => node.lifecycleStatus !== "DELETE"),
      ];
    } catch (error) {
      if (isCancel(error)) throw error;
      // A deployment without the folder endpoints still gets the flat legacy listing.
      return listDefinitions();
    }
  }

  const folderId = folderIdFromNodeId(groupId);
  if (folderId == null) return Promise.resolve([]);
  return http
    .get<FolderChildrenDto>(`/job-folders/${String(folderId)}/children`)
    .then((children) => [
      ...children.folders.map(folderNode),
      ...children.flows.map((flow) => flowNode(flow, groupId)),
    ]);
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
  const parentId = folderIdFromNodeId(p.pid) ?? FOLDER_ROOT_ID;
  return http.post<number>("/job-folders", { name: p.name, parentId }).then(folderNodeId);
}

export function renameJobGroup(p: { id: string; name: string }): Promise<string> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.post<string>("/jobGroup/update", p);
  const folderId = folderIdFromNodeId(p.id);
  if (folderId == null) return Promise.reject(new Error(`Unknown definition group ${p.id}`));
  return http.put<number>(`/job-folders/${String(folderId)}`, { name: p.name }).then(() => p.id);
}

export function deleteJobGroup(id: string): Promise<boolean> {
  if (USE_MOCK_DEFINITION_GROUPS) return http.get<boolean>(`/jobGroup/delete/${id}`);
  const folderId = folderIdFromNodeId(id);
  if (folderId == null) return Promise.reject(new Error(`Unknown definition group ${id}`));
  return http.delete<number>(`/job-folders/${String(folderId)}`).then(() => true);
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
  if (id.startsWith(FOLDER_NODE_PREFIX)) {
    const folderId = folderIdFromNodeId(id);
    if (folderId == null) return Promise.reject(new Error(`Unknown definition folder ${id}`));
    return http.post<number>(`/job-folders/${String(folderId)}/restore`).then(() => undefined);
  }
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

/**
 * Move a definition into another Explorer folder. Workflows carry a folder id; tasks have
 * no folder column in the legacy backend, so only workflows can move between folders.
 */
export async function moveTreeNode(id: string, targetGroupId: string): Promise<boolean> {
  if (USE_MOCK_DEFINITION_GROUPS)
    return http.post<boolean>("/jobTree/move", { id, pid: targetGroupId }).then((moved) => moved);
  if (!id.startsWith("flow:")) return false;
  const folderId = folderIdFromNodeId(targetGroupId);
  if (folderId == null) return false;
  return http.post<number>(`/jobFlow/move/${String(definitionRef(id))}`, { folderId }).then(() => true);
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
