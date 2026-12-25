import { describe, expect, it } from "vitest";

import { requireDefined } from "@/test/requireDefined";
import type { FlowRunDetail, FlowRunGraphNode, JobRun } from "@/types/run";

import { buildRunTimeline } from "./buildRunTimeline";
import { isSingleTaskRun } from "./runDetails";

const origin = "2026-12-06T10:00:00Z";
const next = "2026-12-06T10:01:00Z";
const end = "2026-12-06T10:02:00Z";
const record: JobRun = {
  id: "task-1",
  jobId: "job-1",
  flowRunId: "run-1",
  name: "Load data",
  type: "SHELL",
  status: "SUCCESS",
  startTime: origin,
  endTime: end,
  duration: 120,
};
const node: FlowRunGraphNode = {
  id: record.id,
  label: record.name,
  type: record.type,
  status: record.status,
  x: 0,
  y: 0,
};
const unrecorded: FlowRunGraphNode = {
  ...node,
  id: "job-2",
  label: "Publish metrics",
  status: "WAITING",
};
const run: FlowRunDetail = {
  id: record.flowRunId,
  flowId: "flow-1",
  name: "Pipeline",
  type: "SHELL",
  status: "RUNNING",
  submitter: "Alice",
  startTime: origin,
  duration: 0,
  graph: { nodes: [node], edges: [] },
  nodes: [record],
};

describe("run detail view", () => {
  it("opens a single-task run as a single task", () => {
    expect(isSingleTaskRun(run)).toBe(true);
    expect(isSingleTaskRun({ ...run, type: "SHELL", graph: { nodes: [], edges: [] } })).toBe(true);
  });

  it("keeps graph navigation when the other workflow tasks have no records yet", () => {
    expect(isSingleTaskRun({ ...run, type: "JOB_FLOW", graph: { nodes: [node, unrecorded], edges: [] } })).toBe(false);
    expect(isSingleTaskRun({ ...run, type: "JOB_FLOW" })).toBe(false);
  });
});

describe("execution timeline", () => {
  it("scales observed time intervals without inventing an end or a time for an unrecorded task", () => {
    const timeline = buildRunTimeline({
      ...run,
      graph: { nodes: [node, unrecorded], edges: [] },
      nodes: [
        record,
        { ...record, id: "task-3", startTime: next, endTime: undefined, status: "RUNNING" },
        { ...record, id: "task-4", startTime: "", endTime: undefined, status: "CREATED" },
      ],
    });

    expect(timeline.origin).toBe(Date.parse(origin));
    expect(timeline.span).toBe(120_000);
    expect(timeline.rows.map(({ position, width }) => [position, width])).toEqual([
      [0, 100],
      [50, 0],
      [undefined, undefined],
      [undefined, undefined],
    ]);
    expect(timeline.rows[3]?.task).toMatchObject({ id: unrecorded.id, status: "WAITING" });
  });

  it("shows no interval when an execution reports an end before submission", () => {
    const [row] = buildRunTimeline({ ...run, nodes: [{ ...record, startTime: next, endTime: origin }] }).rows;
    expect(requireDefined(row).width).toBe(0);
  });
});
