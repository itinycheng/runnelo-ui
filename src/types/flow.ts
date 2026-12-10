import type { ExecutionCondition, ExecutionStatus } from "@/constants/enums";

/** Studio's canvas model, adapted to the legacy workflow graph at the API boundary. */
export interface FlowNode {
  /** Canvas node id (stable across save/reload). */
  id: string;
  /** Existing backend JobInfo id when adapting the legacy DAG contract. */
  jobId?: number | undefined;
  precondition?: ExecutionCondition | undefined;
  layoutId?: string | undefined;
  layoutType?: string | undefined;
  /** Backend JobType for task nodes (e.g. "MYSQL_SQL", "SHELL", "FLINK_SQL"). */
  taskType: string;
  label: string;
  description?: string | undefined;
  priority?: string | undefined;
  /** Per-node task config, inlined into the graph (polymorphic per taskType). */
  config?: Record<string, unknown> | undefined;
  /** SQL / shell / jar main content for task types that need it. */
  subject?: string | undefined;
  /** Canvas position. */
  x: number;
  y: number;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  /** Expected upstream status that enables this edge (e.g. "SUCCESS"/"FAILURE"/"default"). */
  status: string;
  expectedStatus?: ExecutionStatus | undefined;
}

export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
}
