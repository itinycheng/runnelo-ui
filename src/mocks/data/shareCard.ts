import type { ExecutionStatus } from "@/constants/enums";
import type { ShareCardSummary } from "@/types/shareCard";
import { execIsRunning } from "@/pages/Runs/runStatus";
import { jobTreeStore } from "./jobTree";
import { mockWorkspaces } from "./workspace";

const STATUS: Record<string, ExecutionStatus | null> = {
  success: "SUCCESS",
  failed: "FAILURE",
  running: "RUNNING",
  stopped: "KILLED",
  pending: null,
  scheduling: null,
};

const RECENT_RUN_COUNT = 12;
const MOCK_ZONE_OFFSET_MS = 8 * 60 * 60_000;

function mockRunIntervalMs(refId: number): number {
  if (refId % 3 === 0) return 5 * 60_000;
  if (refId % 3 === 1) return 60 * 60_000;
  return 7 * 24 * 60 * 60_000;
}

function nextMockRunAt(refId: number, now: Date): Date {
  const next = new Date(now.getTime() + MOCK_ZONE_OFFSET_MS);
  if (refId % 3 === 0) {
    next.setUTCSeconds(0, 0);
    next.setUTCMinutes(Math.floor(next.getUTCMinutes() / 5) * 5 + 5);
  } else if (refId % 3 === 1) {
    next.setUTCMinutes(0, 0, 0);
    next.setUTCHours(next.getUTCHours() + 1);
  } else {
    next.setUTCHours(9, 0, 0, 0);
    next.setUTCDate(next.getUTCDate() + ((8 - next.getUTCDay()) % 7));
    if (next.getTime() - MOCK_ZONE_OFFSET_MS <= now.getTime()) next.setUTCDate(next.getUTCDate() + 7);
  }
  return new Date(next.getTime() - MOCK_ZONE_OFFSET_MS);
}

function mockLastRun(runs: ShareCardSummary["recentRuns"], now: Date, refId: number): ShareCardSummary["lastRun"] {
  const mostRecent = runs[0];
  if (!mostRecent) return null;
  const startedAt = new Date(mostRecent.startedAt).getTime();
  const inFlight = execIsRunning(mostRecent.status);
  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - startedAt) / 1000));
  const durationSeconds = inFlight ? elapsedSeconds : Math.min(55 + (refId % 5) * 23, elapsedSeconds);
  return {
    ...mostRecent,
    endedAt: inFlight ? null : new Date(startedAt + durationSeconds * 1000).toISOString(),
    durationSeconds,
  };
}

/** Deterministic mock history for visual review; no production run data is inferred here. */
export function mockShareCard(
  kind: ShareCardSummary["kind"],
  refId: number,
  workspaceId: number,
): ShareCardSummary | null {
  const node = [...jobTreeStore.values()].find(
    (item) => item.kind === kind && item.refId === refId && item.lifecycleStatus !== "DELETE",
  );
  const workspace = mockWorkspaces.find((item) => item.id === workspaceId);
  if (!node || !workspace) return null;
  const now = new Date();
  const checkedAt = now.toISOString();
  const latest = STATUS[node.status ?? "pending"] ?? (node.lifecycleStatus === "SCHEDULING" ? "SUCCESS" : null);
  const runIntervalMs = mockRunIntervalMs(refId);
  const nextRun = nextMockRunAt(refId, now);
  const recentRuns = latest
    ? Array.from({ length: RECENT_RUN_COUNT }, (_, index) => ({
        status: index === 0 ? latest : (index + refId) % 5 === 0 ? ("FAILURE" as const) : ("SUCCESS" as const),
        startedAt: new Date(nextRun.getTime() - (index + 1) * runIntervalMs).toISOString(),
      }))
    : [];
  return {
    kind,
    refId,
    workspaceId,
    workspaceName: workspace.name,
    workspaceIsDefault: workspace.isDefault === true,
    timeZone: "Asia/Shanghai",
    name: node.name,
    creatorName: "admin",
    scheduleStatus: node.lifecycleStatus ?? "OFFLINE",
    nextRunAt: node.lifecycleStatus === "SCHEDULING" ? nextRun.toISOString() : null,
    lastRun: mockLastRun(recentRuns, now, refId),
    recentRuns,
    checkedAt,
  };
}
