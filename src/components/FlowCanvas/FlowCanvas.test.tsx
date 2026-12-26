import { render, screen } from "@testing-library/react";
import type { Edge, Node } from "@xyflow/react";
import { expect, it } from "vitest";

import { requireDefined } from "@/test/requireDefined";

import { FlowCanvas } from ".";
import { appendStatusEdge, routeCanvasEdges } from "./routing";

it("gives each mounted canvas its own grid pattern and arrow marker", () => {
  const nodes: Node[] = [
    { id: "source", position: { x: 0, y: 0 }, data: { label: "Source" } },
    { id: "target", position: { x: 0, y: 100 }, data: { label: "Target" } },
  ];
  const edges: Edge[] = [{ id: "edge", source: "source", target: "target" }];

  render(
    <>
      <div hidden>
        <FlowCanvas nodes={nodes} edges={edges} showMiniMap={false} showControls={false} />
      </div>
      <FlowCanvas nodes={nodes} edges={edges} showMiniMap={false} showControls={false} />
    </>,
  );

  const [hiddenCanvas, activeCanvas] = screen.getAllByTestId("rf__wrapper");
  for (const selector of ["pattern[id]", "marker[id]"]) {
    const hiddenId = requireDefined(hiddenCanvas).querySelector(selector)?.id;
    const activeId = requireDefined(activeCanvas).querySelector(selector)?.id;
    expect(hiddenId).toBeTruthy();
    expect(activeId).toBeTruthy();
    expect(activeId).not.toBe(hiddenId);
  }
});

it("rejects a second dependency between the same tasks regardless of the chosen ports", () => {
  const horizontal = {
    source: "source",
    target: "target",
    sourceHandle: "right-out",
    targetHandle: "left-in",
  };
  const vertical = { ...horizontal, sourceHandle: "bottom-out", targetHandle: "top-in" };
  const edges = appendStatusEdge(horizontal, []);
  expect(edges).toEqual([expect.objectContaining(horizontal)]);
  expect(requireDefined(edges[0]).data?.["status"]).toBe("SUCCESS");

  const saved = [{ id: requireDefined(edges[0]).id, source: horizontal.source, target: horizontal.target }];
  expect(appendStatusEdge(vertical, edges)).toBe(edges);
  expect(appendStatusEdge(vertical, saved)).toBe(saved);

  const other = { ...requireDefined(saved[0]), target: "another-task" };
  const next = appendStatusEdge(horizontal, [other]);
  expect(next).toEqual([other, expect.objectContaining(horizontal)]);
  expect(requireDefined(next[1]).id).not.toBe(other.id);
});

it("assigns separate lanes to sibling dependencies", () => {
  const nodes: Node[] = [
    { id: "source", type: "taskNode", position: { x: 200, y: 0 }, data: {} },
    { id: "left", type: "taskNode", position: { x: 0, y: 160 }, data: {} },
    { id: "right", type: "taskNode", position: { x: 400, y: 160 }, data: {} },
  ];
  const edges: Edge[] = [
    { id: "left-edge", source: "source", target: "left" },
    { id: "right-edge", source: "source", target: "right" },
  ];

  const routed = routeCanvasEdges(nodes, edges);
  const offsets = routed.map((edge) => edge.data?.["flowLaneOffset"]);

  expect(offsets).toEqual([-9, 9]);
  expect(routed.every((edge) => edge.sourceHandle === "bottom-out" && edge.targetHandle === "top-in")).toBe(true);
});

it("keeps ports fixed when the canvas uses a left-to-right layout", () => {
  const nodes: Node[] = [
    { id: "source", type: "taskNode", position: { x: 0, y: 0 }, data: {} },
    { id: "target", type: "taskNode", position: { x: 240, y: 0 }, data: {} },
  ];
  const routed = routeCanvasEdges(nodes, [{ id: "edge", source: "source", target: "target" }], "LR");

  expect(routed[0]).toEqual(expect.objectContaining({ sourceHandle: "right-out", targetHandle: "left-in" }));
});
