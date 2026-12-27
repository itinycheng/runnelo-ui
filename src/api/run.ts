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

function getFlowRunPage(params: FlowRunListParams, status = params.status, options?: FlowRunRequestOptions) {
  const needsClientFiltering = Boolean(isNonEmptyString(params.flowId) || params.type);
  return http.get<IPage<LegacyFlowRunDto>>("/jobFlowRun/page", {
    suppressErrorToast: options?.suppressErrorToast,
    ...(options?.signal === undefined ? {} : { signal: options.signal }),
    params: {
      ...toPageParams({
        page: needsClientFiltering ? 1 : params.page,
        pageSize: needsClientFiltering ? LEGACY_CLIENT_FILTER_LIMIT : params.pageSize,
      }),
      name: params.name,
      status,
      startTime: formatBackendDateTime(params.startFrom),
      endTime: formatBackendDateTime(params.startTo),
      sort: "-id",
    },
  });
}

function clientFilter(items: FlowRun[], params: FlowRunListParams): FlowRun[] {
  return items.filter(
    (run) =>
      (!isNonEmptyString(params.flowId) || run.flowId === params.flowId) &&
      (!isNonEmptyString(params.type) || run.type === params.type),
  );
}

function newestRunFirst(a: FlowRun, b: FlowRun): number {
  // Legacy pages sort by numeric execution ID. Mock runs use prefixed IDs and sort by start time.
  if (/^\d+$/.test(a.id) && /^\d+$/.test(b.id)) return b.id.localeCompare(a.id, undefined, { numeric: true });
  return b.startTime.localeCompare(a.startTime) || b.id.localeCompare(a.id);
}

/** Unified list of top-level runs (single-task + composite flow) from `/jobFlowRun/page`. */
export function getFlowRuns(
  params: FlowRunListParams,
  options?: FlowRunRequestOptions,
): Promise<PaginatedResponse<FlowRun>> {
  const statuses = params.statuses != null && params.statuses.length > 0 ? params.statuses : undefined;
  if (statuses && statuses.length > 1) {
    // Fetch the prefix required for this page from each status before merging the results.
    const mergedPage = { ...params, page: 1, pageSize: params.page * params.pageSize };
    return Promise.all([...new Set(statuses)].map((status) => getFlowRunPage(mergedPage, status, options))).then(
      (pages) => {
        const all = clientFilter(pages.flatMap((page) => page.records.map(adaptFlowRun)).sort(newestRunFirst), params);
        const start = (params.page - 1) * params.pageSize;
        return {
          data: all.slice(start, start + params.pageSize),
          total:
            isNonEmptyString(params.flowId) || isNonEmptyString(params.type)
              ? all.length
              : pages.reduce((total, page) => total + page.total, 0),
          page: params.page,
          pageSize: params.pageSize,
        };
      },
    );
  }

  return getFlowRunPage(params, statuses?.[0], options).then((page) => {
    const mapped = clientFilter(page.records.map(adaptFlowRun), params);
    if (isNonEmptyString(params.flowId) || isNonEmptyString(params.type)) {
      const start = (params.page - 1) * params.pageSize;
      return {
        data: mapped.slice(start, start + params.pageSize),
        total: mapped.length,
        page: params.page,
        pageSize: params.pageSize,
      };
    }
    return ipageToPaginated({ ...page, records: mapped });
  });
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
