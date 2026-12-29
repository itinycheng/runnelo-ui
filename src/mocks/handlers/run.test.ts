import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getFlowRunDetail, getFlowRuns, getJobRunLog, killFlowRun } from "@/api/run";
import type { ExecutionStatus } from "@/constants/enums";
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
  it("requests one server page for a status group and uses its total", async ({ onTestFinished }) => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const statuses = [...new Set<ExecutionStatus>(["FAILURE", "ERROR", ...all.data.slice(0, 2).map((r) => r.status)])];
    const matches = all.data.filter((r) => statuses.includes(r.status));
    const requests: URLSearchParams[] = [];
    const capture = ({ request }: { request: Request }) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/jobFlowRun/page") requests.push(url.searchParams);
    };
    server.events.on("request:start", capture);
    onTestFinished(() => {
      server.events.removeListener("request:start", capture);
    });
    const page = await getFlowRuns({ page: 2, pageSize: 1, statuses, status: "SUCCESS" });
    expect(requests.map((query) => Object.fromEntries(query))).toEqual([
      { page: "2", size: "1", statuses: statuses.join(","), sort: "-id" },
    ]);
    expect(page.data.map((run) => run.id)).toEqual([requireDefined(matches[1]).id]);
    expect(page.total).toBe(matches.length);
  });
  it("falls back to the single status when the group is empty", async () => {
    const { data } = await getFlowRuns({ page: 1, pageSize: 1 });
    const { status } = requireDefined(data[0]);
    const page = await getFlowRuns({ page: 1, pageSize: 5, statuses: [], status });
    expect(page.data.length).toBeGreaterThan(0);
    expect(page.data.every((run) => run.status === status)).toBe(true);
  });
  it("kill sets status KILLED", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const killed = await killFlowRun(requireDefined(all.data[0]).id);
    expect(killed.status).toBe("KILLED");
  });
  it("loads a standalone task log by its execution ID", async () => {
    const all = await getFlowRuns({ page: 1, pageSize: 50 });
    const single = requireDefined(all.data.find((run) => run.type === "SHELL"));
    const detail = await getFlowRunDetail(single.id);
    expect(detail.nodes).toHaveLength(1);
    expect(requireDefined(detail.nodes[0]).id).not.toBe(single.id);
    const log = await getJobRunLog(requireDefined(detail.nodes[0]).id);
    expect(typeof log.content).toBe("string");
  });
});
