import {
  adaptFlowRun,
  adaptFlowRunDetail,
  adaptJobRun,
  adaptRunLog,
  type LegacyFlowRunDto,
  type LegacyJobRunDto,
} from "@/api/legacy/contracts";
import { formatBackendDateTime } from "@/api/legacy/date";
import { type IPage, ipageToPaginated, type PaginatedResponse, toPageParams } from "@/types/common";
import type { FlowRun, FlowRunDetail, FlowRunListParams, RunLog } from "@/types/run";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { http } from "@/utils/request";

const LEGACY_CLIENT_FILTER_LIMIT = 1_000;

interface FlowRunRequestOptions {
  suppressErrorToast?: boolean;
  signal?: AbortSignal;
}

/** Unified list of top-level runs (single-task + composite flow) from `/jobFlowRun/page`. */
export async function getFlowRuns(
  params: FlowRunListParams,
  options?: FlowRunRequestOptions,
): Promise<PaginatedResponse<FlowRun>> {
  // The page endpoint does not yet support flow ID or type filters.
  const needsClientFiltering = isNonEmptyString(params.flowId) || isNonEmptyString(params.type);
  const page = await http.get<IPage<LegacyFlowRunDto>>("/jobFlowRun/page", {
    ...options,
    params: {
      ...toPageParams(needsClientFiltering ? { page: 1, pageSize: LEGACY_CLIENT_FILTER_LIMIT } : params),
      name: params.name,
      ...(params.statuses && params.statuses.length > 0
        ? { statuses: params.statuses.join(",") }
        : { status: params.status }),
      startTime: formatBackendDateTime(params.startFrom),
      endTime: formatBackendDateTime(params.startTo),
      sort: "-id",
    },
  });
  const records = page.records.map(adaptFlowRun);
  if (!needsClientFiltering) return ipageToPaginated({ ...page, records });

  const matches = records.filter(
    (run) =>
      (!isNonEmptyString(params.flowId) || run.flowId === params.flowId) &&
      (!isNonEmptyString(params.type) || run.type === params.type),
  );
  const start = (params.page - 1) * params.pageSize;
  return {
    data: matches.slice(start, start + params.pageSize),
    total: matches.length,
    page: params.page,
    pageSize: params.pageSize,
  };
}

/** Full detail for one flow run, including the graph + node runs. */
export function getFlowRunDetail(id: string, options?: FlowRunRequestOptions): Promise<FlowRunDetail> {
  return Promise.all([
    http.get<LegacyFlowRunDto>(`/jobFlowRun/get/${id}`, options),
    http.get<IPage<LegacyJobRunDto>>("/jobRun/page", {
      ...options,
      params: { page: 1, size: LEGACY_CLIENT_FILTER_LIMIT, flowRunId: id, sort: "+id" },
    }),
  ]).then(([flow, jobs]) => adaptFlowRunDetail(flow, jobs.records));
}

export function killFlowRun(id: string): Promise<FlowRun> {
  return http
    .get<number>(`/jobFlowRun/kill/${id}`)
    .then(() => http.get<LegacyFlowRunDto>(`/jobFlowRun/get/${id}`).then(adaptFlowRun));
}

/** Page server-filtered execution records for a single task definition. */
export async function getTaskRuns(taskId: number, page: number, signal?: AbortSignal) {
  const result = await http.get<IPage<LegacyJobRunDto>>("/jobRun/page", {
    params: { ...toPageParams({ page, pageSize: 10 }), jobId: taskId, sort: "-id" },
    ...(signal === undefined ? {} : { signal }),
    suppressErrorToast: true,
  });
  return ipageToPaginated({ ...result, records: result.records.map(adaptJobRun) });
}

/** Log for a single node-level job run. */
export function getJobRunLog(jobRunId: string, signal?: AbortSignal): Promise<RunLog> {
  return http
    .get<LegacyJobRunDto>(`/jobRun/get/${jobRunId}`, {
      ...(signal === undefined ? {} : { signal }),
      suppressErrorToast: signal !== undefined,
    })
    .then(adaptRunLog);
}
