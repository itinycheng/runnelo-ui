import { getJobInfo } from "@/api/job";
import { getJobFlow } from "@/api/jobFlow";
import { getFlowRuns, getTaskRuns } from "@/api/run";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import type { ShareCardSummary } from "@/types/shareCard";
import type { Workspace } from "@/types/workspace";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { isRecord } from "@/utils/isRecord";
import { http } from "@/utils/request";

/** Preview-only transport until the backend defines a public summary contract. */
export function getShareCardPreview(kind: "task" | "workflow", refId: number, workspaceId: number) {
  if (!USE_MOCK_DEFINITION_GROUPS) return Promise.reject(new Error("Share card preview requires mock mode"));
  return http.get<ShareCardSummary>(`/share-preview/${kind}/${String(refId)}`, {
    params: { workspaceId },
    suppressErrorToast: true,
  });
}

/** Build a scoped summary through the existing definition and run-history APIs. */
export async function getShareCard(
  kind: ShareCardSummary["kind"],
  refId: number,
  workspace: Workspace,
  signal: AbortSignal,
): Promise<ShareCardSummary> {
  const definition = await (kind === "task" ? getJobInfo(refId) : getJobFlow(refId));
  signal.throwIfAborted();
  if (!isRecord(definition) || definition.status === "DELETE") throw new Error("Definition is unavailable");

  const history = await (kind === "task"
    ? getTaskRuns(refId, 1, signal)
    : getFlowRuns({ flowId: String(refId), page: 1, pageSize: 12 }, { signal, suppressErrorToast: true }));
  const runs = history.data.filter((run) => isNonEmptyString(run.startTime));
  const latest = runs[0];

  return {
    kind,
    refId,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    workspaceIsDefault: workspace.isDefault === true,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    name: definition.name,
    creatorName: null,
    scheduleStatus: definition.status ?? "OFFLINE",
    nextRunAt: null,
    lastRun: latest
      ? {
          status: latest.status,
          startedAt: latest.startTime,
          endedAt: latest.endTime ?? null,
          durationSeconds: isNonEmptyString(latest.endTime) || latest.duration > 0 ? latest.duration : null,
        }
      : null,
    recentRuns: runs.map((run) => ({ status: run.status, startedAt: run.startTime })),
    checkedAt: new Date().toISOString(),
  };
}
