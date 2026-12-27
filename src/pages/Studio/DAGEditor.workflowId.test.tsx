import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getWorkflowCanvas } from "@/api/jobFlow";
import { useJobStore } from "@/stores/jobStore";

import DAGEditor from "./DAGEditor";

vi.mock("@/api/jobFlow", () => ({
  getWorkflowCanvas: vi.fn().mockResolvedValue({ type: "JOB_FLOW", graph: { nodes: [], edges: [] } }),
}));
vi.mock("@/components/FlowCanvas", () => ({ FlowCanvas: () => <div /> }));

describe("DAG editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useJobStore.setState({ selectedNode: { id: "wf-random", refId: 17, name: "Flow", kind: "workflow", pid: "g-1" } });
  });

  it("loads its own workflow once in Strict Mode, even when the tree selection changes", async () => {
    render(<DAGEditor workflowId={17} workflowName="Flow" />, { reactStrictMode: true });
    await waitFor(() => {
      expect(getWorkflowCanvas).toHaveBeenCalledWith("17");
    });

    act(() => {
      useJobStore.setState({ selectedNode: { id: "task-random", refId: 19, name: "Task", kind: "task", pid: "g-1" } });
    });
    expect(getWorkflowCanvas).toHaveBeenCalledTimes(1);
  });
});
