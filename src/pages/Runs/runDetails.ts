import dayjs from "dayjs";

import type { FlowRunDetail, JobRun } from "@/types/run";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { isFlowType } from "./runStatus";

export function isSingleTaskRun(run: FlowRunDetail): boolean {
  // The legacy API also wraps standalone tasks in a one-vertex job list.
  return !isFlowType(run.type) || (run.type === "JOB_LIST" && run.graph.nodes.length === 1 && run.nodes.length <= 1);
}

export function parseRunTime(value?: string): number | undefined {
  if (!isNonEmptyString(value)) return undefined;
  const time = dayjs(value).valueOf();
  return Number.isFinite(time) ? time : undefined;
}

export function formatRunTime(value?: string): string {
  const time = parseRunTime(value);
  return time == null ? "-" : new Date(time).toLocaleString();
}

export type RunTask = Pick<JobRun, "id" | "name" | "status" | "type">;

export function getRunTasks(run: FlowRunDetail): RunTask[] {
  const recordedIds = new Set(run.nodes.map((node) => node.id));
  const pending = run.graph.nodes
    .filter((node) => !recordedIds.has(node.id))
    .map(({ id, label, type, status }) => ({ id, name: label, type, status }));
  return [...run.nodes, ...pending];
}

export function formatRunTags(tags: string[] | undefined): string {
  return (tags ?? []).join(", ") || "-";
}
