import type { BackendStatusCountDto } from "@/api/legacy/contracts";
import { formatBackendDateTime } from "@/api/legacy/date";
import { http } from "@/utils/request";

const FAILED_STATUSES = ["FAILURE", "KILLED", "ABNORMAL", "ERROR", "NOT_EXIST", "EXPECTED_FAILURE"] as const;
const RUNNING_STATUSES = ["SUBMITTED", "RUNNING", "CREATED", "KILLING", "WAITING"] as const;

export interface DashboardStats {
  totalTasks: number;
  successTasks: number;
  failedTasks: number;
  runningTasks: number;
}

export type TrendRange = "7d" | "14d" | "30d";

export interface TrendDataPoint {
  date: string;
  counts: Record<string, number>;
}

function sumStatuses(counts: Record<string, number>, statuses: readonly string[]) {
  return statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
}

export function countFailedTasks(counts: Record<string, number>) {
  return sumStatuses(counts, FAILED_STATUSES);
}

export function getStats(): Promise<DashboardStats> {
  const end = new Date();
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1_000);
  return http
    .get<BackendStatusCountDto[]>("/dashboard/jobFlowRunStatusCount", {
      params: { startTime: formatBackendDateTime(start), endTime: formatBackendDateTime(end) },
    })
    .then((rows) => {
      const counts = Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
      return {
        totalTasks: Object.values(counts).reduce((total, count) => total + count, 0),
        successTasks: counts["SUCCESS"] ?? 0,
        failedTasks: countFailedTasks(counts),
        runningTasks: sumStatuses(counts, RUNNING_STATUSES),
      };
    });
}

export function getTrend(range: TrendRange) {
  return http.get<TrendDataPoint[]>("/dashboard/trend", { params: { range } });
}
