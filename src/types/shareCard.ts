import type { ExecutionStatus } from "@/constants/enums";
import type { WorkflowLifecycleStatus } from "@/types/job";

/** Public-facing summary fields. Keep definition settings and run details out of this model. */
export interface ShareCardSummary {
  kind: "task" | "workflow";
  refId: number;
  workspaceId: number;
  workspaceName: string;
  workspaceIsDefault: boolean;
  /** IANA time zone used for every displayed timestamp and the schedule. */
  timeZone: string;
  name: string;
  creatorName: string | null;
  scheduleStatus: WorkflowLifecycleStatus;
  nextRunAt: string | null;
  lastRun: {
    status: ExecutionStatus;
    startedAt: string;
    endedAt: string | null;
    /** Completed duration or elapsed time at checkedAt, in seconds. */
    durationSeconds: number | null;
  } | null;
  /** Up to 12 runs, newest first. The card renders them oldest to newest. */
  recentRuns: { status: ExecutionStatus; startedAt: string }[];
  checkedAt: string;
}
