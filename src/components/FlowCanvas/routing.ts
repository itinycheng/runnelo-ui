import { addEdge, type Connection, type Edge, type Node, Position } from "@xyflow/react";

import { TASK_NODE_HEIGHT, TASK_NODE_MAX_WIDTH, TASK_PORTS } from "./constants";

function taskNodeSize(node: Node) {
  return {
    width: node.measured?.width ?? node.width ?? TASK_NODE_MAX_WIDTH,
    height: node.measured?.height ?? node.height ?? TASK_NODE_HEIGHT,
  };
}

function facingSides(source: Node, target: Node): [Position, Position] {
  const sourceSize = taskNodeSize(source);
  const targetSize = taskNodeSize(target);
  const dx = target.position.x - source.position.x;
  const dy = target.position.y - source.position.y;
  const rightGap = dx - sourceSize.width;
  const leftGap = -dx - targetSize.width;
  const bottomGap = dy - sourceSize.height;
  const topGap = -dy - targetSize.height;

  // Prefer the axis with more open space between the node borders.
  if (Math.max(rightGap, leftGap) > Math.max(bottomGap, topGap)) {
    return rightGap >= leftGap ? [Position.Right, Position.Left] : [Position.Left, Position.Right];
  }
  return bottomGap >= topGap ? [Position.Bottom, Position.Top] : [Position.Top, Position.Bottom];
}

/** Derive rendered ports from current node positions on each canvas update. */
export function routeCanvasEdges(nodes: Node[], edges: Edge[]): Edge[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  return edges.map((edge) => {
    const source = nodesById.get(edge.source);
    const target = nodesById.get(edge.target);
    if (source?.type !== "taskNode" || target?.type !== "taskNode") return edge;

    const [from, to] = facingSides(source, target);
    const sourceHandle = TASK_PORTS[from].source;
    const targetHandle = TASK_PORTS[to].target;
    if (sourceHandle === edge.sourceHandle && targetHandle === edge.targetHandle) return edge;
    return { ...edge, sourceHandle, targetHandle };
  });
}

export function appendStatusEdge(connection: Connection, edges: Edge[]): Edge[] {
  // A dependency persists its task IDs and condition. Ports only affect its rendering.
  if (edges.some(({ source, target }) => source === connection.source && target === connection.target)) return edges;

  const next = addEdge({ ...connection, type: "status", data: { status: "default" } }, edges);
  if (next === edges) return edges;

  const added = next[next.length - 1];
  if (added === undefined) return edges;
  let id = added.id;
  for (let suffix = 2; edges.some((edge) => edge.id === id); suffix++) id = `${added.id}-${String(suffix)}`;
  return id === added.id ? next : [...edges, { ...added, id }];
}
