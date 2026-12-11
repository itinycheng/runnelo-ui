import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "@/api/jobFlow";

import { useJobStore } from "./jobStore";

vi.mock("@/api/jobFlow");

describe("jobStore JobFlow actions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loadJobFlow delegates to getJobFlow", async () => {
    vi.mocked(api.getJobFlow).mockResolvedValue({ id: 3, name: "f", type: "JOB_FLOW" } as never);
    const f = await useJobStore.getState().loadJobFlow("3");
    expect(api.getJobFlow).toHaveBeenCalledWith("3");
    expect(f?.name).toBe("f");
  });

  it("loadJobFlow returns null on error", async () => {
    vi.mocked(api.getJobFlow).mockRejectedValue(new Error("boom"));
    expect(await useJobStore.getState().loadJobFlow("x")).toBeNull();
  });

  it("creates workflow definitions and scopes updates to the submitted settings", async () => {
    vi.mocked(api.createJobFlow).mockResolvedValue(9 as never);
    vi.mocked(api.updateJobFlow).mockResolvedValue(9 as never);
    await useJobStore.getState().saveJobFlow("tmp", { name: "n", type: "JOB_FLOW" } as never);
    expect(api.createJobFlow).toHaveBeenCalled();
    await useJobStore.getState().saveJobFlow("9", { id: 9, name: "n", type: "JOB_FLOW" } as never);
    expect(api.updateJobFlow).toHaveBeenCalled();

    vi.mocked(api.getJobFlow).mockResolvedValueOnce({
      id: 9,
      name: "n",
      type: "JOB_FLOW",
      config: { parallelism: 1, startJobId: 42 },
      flow: { vertices: [], edges: [] },
    });
    await useJobStore.getState().saveJobFlow("9", { config: { parallelism: 3 } });
    expect(api.updateJobFlow).toHaveBeenLastCalledWith({ id: 9, config: { parallelism: 3, startJobId: 42 } });
  });

  it("runOnce triggers runFlowOnce and returns a string flowRunId", async () => {
    vi.mocked(api.runFlowOnce).mockResolvedValue(777 as never);
    const id = await useJobStore.getState().runOnce("5");
    expect(api.runFlowOnce).toHaveBeenCalledWith("5");
    expect(id).toBe("777");
  });

  it("setLifecycleStatus maps SCHEDULING->start, others->stop", async () => {
    vi.mocked(api.startSchedule).mockResolvedValue(1 as never);
    vi.mocked(api.stopSchedule).mockResolvedValue(1 as never);
    useJobStore.setState({
      treeData: [{ id: "5", name: "f", kind: "workflow", pid: "", lifecycleStatus: "ONLINE" }],
    });
    await useJobStore.getState().setLifecycleStatus("5", "SCHEDULING");
    expect(api.startSchedule).toHaveBeenCalledWith("5");
    await useJobStore.getState().setLifecycleStatus("5", "ONLINE");
    expect(api.stopSchedule).toHaveBeenCalledWith("5");
  });
});
