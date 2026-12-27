import { expect, it, vi } from "vitest";

import type { JobInfo } from "@/types/entities";

import { getJobInfo } from "./job";
import { getJobFlow } from "./jobFlow";
import { resolveTaskRunTarget } from "./taskRun";

vi.mock("./job", () => ({ getJobInfo: vi.fn() }));
vi.mock("./jobFlow", () => ({ getJobFlow: vi.fn() }));

const task: JobInfo = {
  id: 19,
  flowId: 5,
  name: "Task",
  type: "SHELL",
  execMode: "BATCH",
  routeUrl: [1],
  status: "OFFLINE",
};

it("rejects an offline task before submitting it to the scheduler", async () => {
  vi.mocked(getJobInfo).mockResolvedValueOnce(task);
  await expect(resolveTaskRunTarget(task)).rejects.toMatchObject({ reason: "runTaskNeedsOnline" });
});

it("can run a task brought online after its editor was opened", async () => {
  vi.mocked(getJobInfo).mockResolvedValueOnce({ ...task, status: "ONLINE" });
  vi.mocked(getJobFlow).mockResolvedValueOnce({
    id: 5,
    name: "Flow",
    type: "JOB_FLOW",
    status: "SCHEDULING",
    flow: { vertices: [{ id: 7, jobId: 19, precondition: "ALL_MATCHED" }], edges: [] },
  });
  await expect(resolveTaskRunTarget(task)).resolves.toEqual({ flowId: 5, startJobId: 7 });
});
