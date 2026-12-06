import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { setupServer } from "msw/node";
import { runHandlers } from "@/mocks/handlers/run";
import { getFlowRuns, getFlowRunDetail, killFlowRun, getJobRunLog } from "@/api/run";

const server = setupServer(...runHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

describe("jobFlowRun endpoints", () => {
  it("pages flow runs with total", async () => {
    const res = await getFlowRuns({ page: 1, pageSize: 5 });
    expect(res.data.length).toBeLessThanOrEqual(5);
    expect(res.total).toBeGreaterThan(0);
    expect(res.data.every((r) => typeof r.status === "string" && typeof r.type === "string")).toBe(true);
  });
  it("filters runs by workflow ID", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const fid = all.data[0].flowId;
    const filtered = await getFlowRuns({ page: 1, pageSize: 50, flowId: fid });
    expect(filtered.data.length).toBeGreaterThan(0);
    expect(filtered.data.every((r) => r.flowId === fid)).toBe(true);
  });
  it("loads legacy flow detail and its node runs", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const composite = all.data.find((r) => r.type === "JOB_FLOW")!;
    expect((await getFlowRunDetail(composite.id)).nodes.length).toBeGreaterThan(1);
  });
  it("filters by statuses (CSV bucket, e.g. dashboard failed panel)", async () => {
    const res = await getFlowRuns({ page: 1, pageSize: 50, statuses: ["FAILURE", "ERROR"] });
    expect(res.data.length).toBeGreaterThan(0);
    expect(res.data.every((r) => r.status === "FAILURE" || r.status === "ERROR")).toBe(true);
  });
  it("kill sets status KILLED", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const killed = await killFlowRun(all.data[0].id);
    expect(killed.status).toBe("KILLED");
  });
  it("loads a standalone task log by its execution ID", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const single = all.data.find((run) => run.type === "JOB_LIST")!;
    const detail = await getFlowRunDetail(single.id);
    expect(detail.nodes).toHaveLength(1);
    expect(detail.nodes[0].id).not.toBe(single.id);
    const log = await getJobRunLog(detail.nodes[0].id);
    expect(typeof log.content).toBe("string");
  });
});
