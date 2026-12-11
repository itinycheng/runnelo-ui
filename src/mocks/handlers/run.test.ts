import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getFlowRunDetail, getFlowRuns, getJobRunLog, killFlowRun } from "@/api/run";
import { runHandlers } from "@/mocks/handlers/run";
import { requireDefined } from "@/test/requireDefined";

const server = setupServer(...runHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});
afterAll(() => {
  server.close();
});

describe("jobFlowRun endpoints", () => {
  it("pages flow runs with total", async () => {
    const res = await getFlowRuns({ page: 1, pageSize: 5 });
    expect(res.data.length).toBeLessThanOrEqual(5);
    expect(res.total).toBeGreaterThan(0);
    expect(res.data.every((r) => typeof r.status === "string" && typeof r.type === "string")).toBe(true);
  });
  it("filters runs by workflow ID", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const fid = requireDefined(all.data[0]).flowId;
    const filtered = await getFlowRuns({ page: 1, pageSize: 50, flowId: fid });
    expect(filtered.data.length).toBeGreaterThan(0);
    expect(filtered.data.every((r) => r.flowId === fid)).toBe(true);
  });
  it("loads legacy flow detail and its node runs", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const composite = requireDefined(all.data.find((r) => r.type === "JOB_FLOW"));
    expect((await getFlowRunDetail(composite.id)).nodes.length).toBeGreaterThan(1);
  });
  it("merges status groups across pages and reports the whole group's total", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const statuses = ["FAILURE", "ERROR", "ABNORMAL", "EXPECTED_FAILURE", "NOT_EXIST"] as const;
    const matches = all.data.filter((r) => statuses.some((status) => status === r.status));
    expect(matches.length).toBeGreaterThan(2);
    const page = await getFlowRuns({ page: 2, pageSize: 1, statuses: [...statuses] });
    expect(page.data.map((run) => run.id)).toEqual([requireDefined(matches[1]).id]);
    expect(page.total).toBe(matches.length);
  });
  it("kill sets status KILLED", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const killed = await killFlowRun(requireDefined(all.data[0]).id);
    expect(killed.status).toBe("KILLED");
  });
  it("loads a standalone task log by its execution ID", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const single = requireDefined(all.data.find((run) => run.type === "JOB_LIST"));
    const detail = await getFlowRunDetail(single.id);
    expect(detail.nodes).toHaveLength(1);
    expect(requireDefined(detail.nodes[0]).id).not.toBe(single.id);
    const log = await getJobRunLog(requireDefined(detail.nodes[0]).id);
    expect(typeof log.content).toBe("string");
  });
});
