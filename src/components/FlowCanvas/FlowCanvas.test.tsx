import { render, screen } from "@testing-library/react";
import { MarkerType, type Edge, type Node } from "@xyflow/react";
import { expect, it } from "vitest";
import { FlowCanvas } from ".";

it("gives each mounted canvas its own grid pattern and arrow marker", () => {
  const nodes: Node[] = [
    { id: "source", position: { x: 0, y: 0 }, data: { label: "Source" } },
    { id: "target", position: { x: 0, y: 100 }, data: { label: "Target" } },
  ];
  const edges: Edge[] = [
    { id: "edge", source: "source", target: "target", markerEnd: { type: MarkerType.ArrowClosed } },
  ];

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
    const hiddenId = hiddenCanvas.querySelector(selector)?.id;
    const activeId = activeCanvas.querySelector(selector)?.id;
    expect(hiddenId).toBeTruthy();
    expect(activeId).toBeTruthy();
    expect(activeId).not.toBe(hiddenId);
  }
});
