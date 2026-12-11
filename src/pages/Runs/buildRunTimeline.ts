import type { FlowRunDetail } from "@/types/run";

import { getRunTasks, parseRunTime, type RunTask } from "./runDetails";

export interface RunTimelineRow {
  task: RunTask;
  submitted?: number | undefined;
  ended?: number | undefined;
  position?: number;
  width?: number;
}

export function buildRunTimeline(run: FlowRunDetail) {
  const executions = new Map(run.nodes.map((node) => [node.id, node]));
  const rows: RunTimelineRow[] = getRunTasks(run).map((task) => {
    const record = executions.get(task.id);
    return {
      task,
      submitted: parseRunTime(record?.startTime),
      ended: parseRunTime(record?.endTime),
    };
  });
  const stamps = rows.flatMap(({ submitted, ended }) => [submitted, ended]).filter((value) => value != null);
  const origin = stamps.length ? Math.min(...stamps) : undefined;
  const span = origin == null ? 0 : Math.max(...stamps) - origin;

  return {
    origin,
    span,
    rows: rows.map((row) => {
      const { submitted, ended } = row;
      const from = submitted ?? ended;
      if (origin == null || from == null) return row;
      const duration = submitted == null || ended == null ? 0 : Math.max(0, ended - submitted);
      return {
        ...row,
        position: ((from - origin) / Math.max(span, 1)) * 100,
        width: (duration / Math.max(span, 1)) * 100,
      };
    }),
  };
}
