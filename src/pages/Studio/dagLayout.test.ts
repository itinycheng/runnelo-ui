import type { Edge, Node } from "@xyflow/react";
import { expect, it } from "vitest";

import { requireDefined } from "@/test/requireDefined";

import { arrangeFlowNodes } from "./dagLayout";

it("arranges nodes into Dagre dependency layers", () => {
  const nodes: Node[] = [
    { id: "finish", type: "taskNode", position: { x: 900, y: 20 }, data: {} },
    { id: "branch-b", type: "taskNode", position: { x: 40, y: 280 }, data: {} },
    { id: "start", type: "taskNode", position: { x: 420, y: 460 }, data: {} },
    { id: "branch-a", type: "taskNode", position: { x: 20, y: 80 }, data: {} },
  ];
  const edges: Edge[] = [
    { id: "start-a", source: "start", target: "branch-a" },
    { id: "start-b", source: "start", target: "branch-b" },
    { id: "a-finish", source: "branch-a", target: "finish" },
    { id: "b-finish", source: "branch-b", target: "finish" },
  ];

  const arranged = arrangeFlowNodes(nodes, edges, "TB");
  const positions = new Map(arranged.map((node) => [node.id, node.position]));

  expect(positions.get("start")?.y).toBeLessThan(requireDefined(positions.get("branch-a")).y);
  expect(positions.get("start")?.y).toBeLessThan(requireDefined(positions.get("branch-b")).y);
  expect(positions.get("branch-a")?.y).toBe(requireDefined(positions.get("branch-b")).y);
  expect(requireDefined(positions.get("branch-a")).y).toBeLessThan(requireDefined(positions.get("finish")).y);
});

it("supports a left-to-right layout direction", () => {
  const nodes: Node[] = [
    { id: "source", type: "taskNode", position: { x: 0, y: 0 }, data: {} },
    { id: "target", type: "taskNode", position: { x: 100, y: 100 }, data: {} },
  ];
  const arranged = arrangeFlowNodes(nodes, [{ id: "edge", source: "source", target: "target" }], "LR");

  expect(requireDefined(arranged.find((node) => node.id === "source")).position.x).toBeLessThan(
    requireDefined(arranged.find((node) => node.id === "target")).position.x,
  );
});
