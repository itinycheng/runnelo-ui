import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

import { TASK_NODE_HEIGHT, TASK_NODE_MAX_WIDTH } from "@/components/FlowCanvas/constants";

const LAYOUT_PADDING = 80;
const LAYOUT_COLUMN_GAP = 240;
const LAYOUT_ROW_GAP = 96;

export type DagLayoutDirection = "TB" | "LR";

interface DagreNodeLabel {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

function nodeOrder(left: Node, right: Node) {
  if (left.position.x !== right.position.x) return left.position.x - right.position.x;
  if (left.position.y !== right.position.y) return left.position.y - right.position.y;
  return left.id.localeCompare(right.id);
}

function buildDependencyGraph(nodes: Node[], edges: Edge[]) {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const outgoing = new Map<string, string[]>();
  const indegree = new Map(nodes.map((node) => [node.id, 0]));
  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    const targets = outgoing.get(edge.source) ?? [];
    targets.push(edge.target);
    outgoing.set(edge.source, targets);
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
  }
  return { outgoing, indegree };
}

function calculateRanks(nodes: Node[], outgoing: Map<string, string[]>, indegree: Map<string, number>) {
  const ranks = new Map(nodes.map((node) => [node.id, 0]));
  const queue = nodes
    .filter((node) => indegree.get(node.id) === 0)
    .sort(nodeOrder)
    .map((node) => node.id);
  const processed = new Set<string>();
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const nodeId = queue[cursor];
    if (nodeId === undefined) continue;
    processed.add(nodeId);
    const nextRank = (ranks.get(nodeId) ?? 0) + 1;
    for (const targetId of outgoing.get(nodeId) ?? []) {
      ranks.set(targetId, Math.max(ranks.get(targetId) ?? 0, nextRank));
      const nextIndegree = (indegree.get(targetId) ?? 0) - 1;
      indegree.set(targetId, nextIndegree);
      if (nextIndegree === 0) queue.push(targetId);
    }
  }
  const fallbackRank = Math.max(0, ...ranks.values()) + 1;
  for (const node of nodes) {
    if (!processed.has(node.id)) ranks.set(node.id, fallbackRank);
  }
  return ranks;
}

function groupByRank(nodes: Node[], ranks: Map<string, number>) {
  const layers = new Map<number, Node[]>();
  for (const node of nodes) {
    const rank = ranks.get(node.id) ?? 0;
    const layer = layers.get(rank) ?? [];
    layer.push(node);
    layers.set(rank, layer);
  }
  return layers;
}

function arrangeLayeredNodes(nodes: Node[], edges: Edge[]): Node[] {
  if (nodes.length < 2) return nodes;

  const graph = buildDependencyGraph(nodes, edges);
  const ranks = calculateRanks(nodes, graph.outgoing, graph.indegree);
  const layers = groupByRank(nodes, ranks);
  const maxLayerSize = Math.max(...Array.from(layers.values(), (layer) => layer.length));

  return nodes.map((node) => {
    const rank = ranks.get(node.id) ?? 0;
    const layer = layers.get(rank) ?? [node];
    const index = layer
      .slice()
      .sort(nodeOrder)
      .findIndex((item) => item.id === node.id);
    const yOffset = (maxLayerSize - layer.length) * (LAYOUT_ROW_GAP / 2);
    return {
      ...node,
      position: {
        x: LAYOUT_PADDING + rank * LAYOUT_COLUMN_GAP,
        y: LAYOUT_PADDING + yOffset + Math.max(index, 0) * LAYOUT_ROW_GAP,
      },
    };
  });
}

function nodeDimensions(node: Node) {
  return {
    width: node.measured?.width ?? node.width ?? TASK_NODE_MAX_WIDTH,
    height: node.measured?.height ?? node.height ?? TASK_NODE_HEIGHT,
  };
}

/** Arrange a workflow with Dagre while preserving the node and edge identities. */
export function arrangeFlowNodes(nodes: Node[], edges: Edge[], direction: DagLayoutDirection = "TB"): Node[] {
  if (nodes.length < 2) return nodes;

  const graph = new dagre.graphlib.Graph<Record<string, unknown>, DagreNodeLabel>().setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 72,
    ranksep: 120,
    edgesep: 32,
    marginx: 80,
    marginy: 80,
  });
  const nodeIds = new Set(nodes.map((node) => node.id));
  for (const node of nodes) graph.setNode(node.id, nodeDimensions(node));
  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) graph.setEdge(edge.source, edge.target);
  }

  try {
    dagre.layout(graph);
  } catch {
    return arrangeLayeredNodes(nodes, edges);
  }

  return nodes.map((node) => {
    const position = graph.node(node.id);
    const size = nodeDimensions(node);
    return {
      ...node,
      position: {
        x: (position.x ?? 0) - size.width / 2,
        y: (position.y ?? 0) - size.height / 2,
      },
    };
  });
}
