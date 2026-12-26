import type { Edge, Node } from "@xyflow/react";
import { describe, expect, it } from "vitest";

import { requireDefined } from "@/test/requireDefined";

import { deserializeFlow, findNodeWithoutSavedJob, serializeFlow } from "./dagSerialize";

describe("serializeFlow (new-UI FlowGraph)", () => {
  const nodes: Node[] = [
    {
      id: "wf-1-task1",
      type: "taskNode",
      position: { x: 100.4, y: 40.6 },
      data: { label: "Extract", taskType: "MYSQL_SQL", description: "d", priority: "high" },
    },
    { id: "wf-1-task2", type: "taskNode", position: { x: 400, y: 40 }, data: { label: "Shell", taskType: "SHELL" } },
  ];
  const edges: Edge[] = [
    {
      id: "e1",
      source: "wf-1-task1",
      target: "wf-1-task2",
      sourceHandle: "right-out",
      targetHandle: "left-in",
      type: "status",
      data: { status: "SUCCESS" },
    },
  ];

  it("captures node data + rounded positions", () => {
    const g = serializeFlow(nodes, edges);
    expect(g.nodes).toHaveLength(2);
    expect(g.nodes[0]).toEqual({
      id: "wf-1-task1",
      taskType: "MYSQL_SQL",
      label: "Extract",
      description: "d",
      priority: "high",
      x: 100,
      y: 41,
    });
    // optional fields omitted when absent
    expect(requireDefined(g.nodes[1]).description).toBeUndefined();
    expect(requireDefined(g.nodes[1]).priority).toBeUndefined();
  });

  it("captures graph dependencies and statuses without canvas handle IDs", () => {
    const g = serializeFlow(nodes, edges);
    expect(g.edges).toEqual([{ id: "e1", source: "wf-1-task1", target: "wf-1-task2", status: "SUCCESS" }]);
    const g2 = serializeFlow(nodes, [{ id: "e2", source: "wf-1-task1", target: "wf-1-task2" } as Edge]);
    expect(requireDefined(g2.edges[0]).status).toBe("SUCCESS");
  });

  it("round-trips inline per-node config + subject", () => {
    const withConfig: Node[] = [
      {
        id: "n1",
        type: "taskNode",
        position: { x: 10, y: 20 },
        data: { label: "sql", taskType: "MYSQL_SQL", config: { dsId: 7, retryTimes: 0 }, subject: "SELECT 1" },
      },
    ];
    const graph = serializeFlow(withConfig, []);
    expect(requireDefined(graph.nodes[0]).config).toEqual({ dsId: 7, retryTimes: 0 });
    expect(requireDefined(graph.nodes[0]).subject).toBe("SELECT 1");

    const restored = deserializeFlow(graph);
    expect(requireDefined(restored.nodes[0]).data["config"]).toEqual({ dsId: 7, retryTimes: 0 });
    expect(requireDefined(restored.nodes[0]).data["subject"]).toBe("SELECT 1");
  });

  it("identifies nodes without a persisted positive job id", () => {
    expect(findNodeWithoutSavedJob([{ id: "n1", taskType: "SHELL", label: "Draft", x: 0, y: 0 }])).toEqual(
      expect.objectContaining({ id: "n1" }),
    );
    expect(
      findNodeWithoutSavedJob([{ id: "n1", jobId: 42, taskType: "SHELL", label: "Saved", x: 0, y: 0 }]),
    ).toBeUndefined();
  });
});
