import type { JobInfo } from "@/types/entities";
import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";
import { getTaskTypeDef } from "./tasks/registry";

export function taskPayload(task: JobInfo): JobInfo {
  const {
    id,
    status,
    name,
    flowId,
    description,
    type,
    version,
    deployMode,
    execMode,
    config,
    params,
    subject,
    routeUrl,
  } = task;
  return {
    id,
    status,
    name,
    flowId,
    description,
    type,
    version,
    deployMode,
    execMode,
    config: { ...TASK_RETRY_DEFAULTS, ...config, type } as JobInfo["config"],
    params,
    subject: getTaskTypeDef(type)?.needsSubject === false ? undefined : subject,
    routeUrl,
  };
}

function sortObjectKeys(_key: string, value: unknown) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, (value as Record<string, unknown>)[key]]),
  );
}

/** Object key order is irrelevant and array order is significant. */
export function jsonFingerprint(value: unknown): string {
  return JSON.stringify(value, sortObjectKeys);
}

export function taskFingerprint({ id: _id, status: _status, description, version, params, ...task }: JobInfo): string {
  return jsonFingerprint({ ...task, description: description ?? "", version: version ?? "", params: params ?? {} });
}
