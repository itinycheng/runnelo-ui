import { getAuditLogs } from "@/api/admin";
import type { AuditLog } from "@/types/admin";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

function taskChangeDetail(row: AuditLog, workspaceId: number, taskId: number) {
  if (row.target !== String(taskId) || row.module !== "job") return;
  if (row.action !== "INSERT" && row.action !== "UPDATE") return;
  // Legacy audit rows carry their workspace in the stored entity snapshot.
  try {
    const snapshot: unknown = JSON.parse(row.detail ?? "");
    if (typeof snapshot !== "object" || snapshot === null || !("workspaceId" in snapshot)) return;
    if (String(snapshot.workspaceId) === String(workspaceId)) return JSON.stringify(snapshot, null, 2);
  } catch {
    return undefined;
  }
  return undefined;
}

export async function getTaskChangeHistory(workspaceId: number, taskId: number, page: number, signal?: AbortSignal) {
  const result = await getAuditLogs({ module: "job", target: taskId, page, pageSize: 10 }, signal);
  const data = result.data.flatMap((row) => {
    const detail = taskChangeDetail(row, workspaceId, taskId);
    return isNonEmptyString(detail) ? [{ ...row, detail }] : [];
  });
  return { ...result, data };
}
