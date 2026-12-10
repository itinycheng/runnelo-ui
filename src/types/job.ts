import type { JobType } from "@/constants/enums";

export type JobStatus = "success" | "failed" | "running" | "scheduling" | "stopped" | "pending";

export type TreeNodeKind = "group" | "task" | "workflow";

export interface JobTreeNode {
  id: string;
  name: string;
  kind: TreeNodeKind;
  /** Backend JobType, leaf only — drives the icon for task nodes. */
  jobType?: JobType | undefined;
  /** jobInfo/jobFlow backend id (leaf). */
  refId?: number | undefined;
  /** Parent group id; "" = top level. */
  pid: string;
  children?: JobTreeNode[] | undefined;
  /** Total number of direct children (for the group count badge); may exceed loaded `children` when paginated. */
  childCount?: number | undefined;
  /** Latest run status, used when filtering definitions by run outcome. */
  status?: JobStatus | undefined;
  /** Lifecycle status of a definition node (Task or Workflow). Absent on group nodes. */
  lifecycleStatus?: WorkflowLifecycleStatus | undefined;
  /** Tags bound to this definition. */
  tags?: string[] | undefined;
}

/** Lifecycle status shown for task and workflow definitions in Studio. */
export type WorkflowLifecycleStatus = "OFFLINE" | "ONLINE" | "SCHEDULING" | "DELETE";
