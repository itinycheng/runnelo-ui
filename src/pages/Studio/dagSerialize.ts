import type { Edge, Node } from "@xyflow/react";

import { EXECUTION_CONDITIONS, EXECUTION_STATUSES } from "@/constants/enums";
import type { FlowEdge, FlowGraph, FlowNode } from "@/types/flow";
import { isRecord } from "@/utils/isRecord";

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function normalizedEdgeStatus(value: unknown): "SUCCESS" | "FAILURE" {
  return typeof value === "string" && value.toUpperCase() === "FAILURE" ? "FAILURE" : "SUCCESS";
}

export function findNodeWithoutSavedJob(nodes: FlowNode[]): FlowNode | undefined {
  return nodes.find((node) => !Number.isSafeInteger(node.jobId) || (node.jobId ?? 0) <= 0);
}

/** Serialize canvas state for the graph API adapter. */
export function serializeFlow(nodes: Node[], edges: Edge[]): FlowGraph {
  const flowNodes: FlowNode[] = nodes.map((n) => {
    const data = n.data;
    return {
      id: n.id,
      jobId: typeof data["jobId"] === "number" ? data["jobId"] : undefined,
      precondition: EXECUTION_CONDITIONS.find((condition) => condition === data["precondition"]),
      layoutId: str(data["layoutId"]) || undefined,
      layoutType: str(data["layoutType"]) || undefined,
      taskType: str(data["taskType"]),
      label: str(data["label"]),
      description: str(data["description"]) || undefined,
      priority: str(data["priority"]) || undefined,
      config: isRecord(data["config"]) ? data["config"] : undefined,
      subject: str(data["subject"]) || undefined,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
    };
  });

  const flowEdges: FlowEdge[] = edges.map((e) => {
    const expectedStatus = EXECUTION_STATUSES.find((status) => status === e.data?.["expectedStatus"]);
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      status: expectedStatus ?? normalizedEdgeStatus(e.data?.["status"]),
      expectedStatus,
    };
  });

  return { nodes: flowNodes, edges: flowEdges };
}

/** Compare graph edits independently of changes already saved to task definitions. */
export function graphFingerprint({ nodes, edges }: FlowGraph): string {
  return JSON.stringify({
    nodes: nodes.map(({ id, jobId, x, y }) => [id, jobId, x, y]),
    edges: edges.map(({ id, source, target, expectedStatus, status }) => [
      id,
      source,
      target,
      expectedStatus ?? (status.toUpperCase() === "FAILURE" ? "FAILURE" : "SUCCESS"),
    ]),
  });
}

/** Reconstruct XYFlow canvas nodes/edges from a persisted {@link FlowGraph}. */
export function deserializeFlow(graph: FlowGraph): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = graph.nodes.map((n) => ({
    id: n.id,
    type: "taskNode",
    position: { x: n.x, y: n.y },
    data: {
      label: n.label,
      jobId: n.jobId,
      precondition: n.precondition,
      layoutId: n.layoutId,
      layoutType: n.layoutType,
      taskType: n.taskType,
      description: n.description,
      priority: n.priority,
      config: n.config,
      subject: n.subject,
      nodeType: "task",
    },
  }));

  const edges: Edge[] = graph.edges.map((e) => ({
    id: e.id,
    type: "status",
    source: e.source,
    target: e.target,
    data: { status: e.expectedStatus ?? normalizedEdgeStatus(e.status), expectedStatus: e.expectedStatus },
  }));

  return { nodes, edges };
}
