import { addEdge, type Connection, type Edge, type Node, Position } from "@xyflow/react";

import type { FlowDirection } from "./constants";
import { TASK_NODE_HEIGHT, TASK_NODE_MAX_WIDTH, TASK_PORTS } from "./constants";

function taskNodeSize(node: Node) {
  return {
    width: node.measured?.width ?? node.width ?? TASK_NODE_MAX_WIDTH,
    height: node.measured?.height ?? node.height ?? TASK_NODE_HEIGHT,
  };
}

type RoutedEdgeData = Record<string, unknown> & {
  flowLaneOffset?: number;
  flowLaneIndex?: number;
  flowLaneCount?: number;
};

function nodeCenter(node: Node) {
  const size = taskNodeSize(node);
  return {
    x: node.position.x + size.width / 2,
    y: node.position.y + size.height / 2,
  };
}

/** Derive rendered ports from current node positions on each canvas update. */
export function routeCanvasEdges(nodes: Node[], edges: Edge[], direction: FlowDirection = "TB"): Edge[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const sourcePosition = direction === "LR" ? Position.Right : Position.Bottom;
  const targetPosition = direction === "LR" ? Position.Left : Position.Top;
  const routed = edges.map((edge) => {
    const source = nodesById.get(edge.source);
    const target = nodesById.get(edge.target);
    if (source?.type !== "taskNode" || target?.type !== "taskNode") return edge;

    const sourceHandle = TASK_PORTS[sourcePosition].source;
    const targetHandle = TASK_PORTS[targetPosition].target;
    if (sourceHandle === edge.sourceHandle && targetHandle === edge.targetHandle) return edge;
    return { ...edge, sourceHandle, targetHandle };
  });

  const groups = new Map<string, Edge[]>();
  for (const edge of routed) {
    if (edge.sourceHandle == null || edge.targetHandle == null) continue;
    const key = `${edge.source}:${edge.sourceHandle}:${edge.targetHandle}`;
    const group = groups.get(key) ?? [];
    group.push(edge);
    groups.set(key, group);
  }

  for (const group of groups.values()) {
    const first = group[0];
    if (first === undefined) continue;
    const source = nodesById.get(first.source);
    if (source === undefined) continue;
    const isVertical = direction === "TB";
    group.sort((left, right) => {
      const leftTarget = nodesById.get(left.target);
      const rightTarget = nodesById.get(right.target);
      if (leftTarget === undefined || rightTarget === undefined) return 0;
      const leftCenter = nodeCenter(leftTarget);
      const rightCenter = nodeCenter(rightTarget);
      const leftAxis = isVertical ? leftCenter.x : leftCenter.y;
      const rightAxis = isVertical ? rightCenter.x : rightCenter.y;
      return leftAxis - rightAxis;
    });

    const laneCount = group.length;
    group.forEach((edge, index) => {
      const target = nodesById.get(edge.target);
      if (target === undefined) return;
      const laneOffset = (index - (laneCount - 1) / 2) * 18;
      const data: RoutedEdgeData = { ...(edge.data ?? {}) };
      data.flowLaneOffset = laneOffset;
      data.flowLaneIndex = index;
      data.flowLaneCount = laneCount;
      const edgeIndex = routed.indexOf(edge);
      if (edgeIndex >= 0) routed[edgeIndex] = { ...edge, data };
    });
  }

  return routed;
}

export function appendStatusEdge(connection: Connection, edges: Edge[]): Edge[] {
  // A dependency persists its task IDs and condition. Ports only affect its rendering.
  if (edges.some(({ source, target }) => source === connection.source && target === connection.target)) return edges;

  const next = addEdge({ ...connection, type: "status", data: { status: "SUCCESS" } }, edges);
  if (next === edges) return edges;

  const added = next[next.length - 1];
  if (added === undefined) return edges;
  let id = added.id;
  for (let suffix = 2; edges.some((edge) => edge.id === id); suffix++) id = `${added.id}-${String(suffix)}`;
  return id === added.id ? next : [...edges, { ...added, id }];
}
