import { getTaskTypeDef } from "@/pages/Studio/tasks/registry";
import type { JobInfo } from "@/types/entities";
import { isRecord } from "@/utils/isRecord";

import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";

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
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, value[key]]),
  );
}

/** Object key order is irrelevant and array order is significant. */
export function jsonFingerprint(value: unknown): string {
  return JSON.stringify(value, sortObjectKeys);
}

export function taskFingerprint({ id: _id, status: _status, description, version, params, ...task }: JobInfo): string {
  return jsonFingerprint({ ...task, description: description ?? "", version: version ?? "", params: params ?? {} });
}
