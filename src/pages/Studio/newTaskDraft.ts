import { JOB_TYPE_CLASSIFICATION, type JobType } from "@/constants/enums";
import type { JobInfo } from "@/types/entities";

import { TASK_RETRY_DEFAULTS } from "./JobForm.typeChange";

export function newTaskDraft(name: string, type: JobType, flowId?: number): JobInfo {
  return {
    name,
    flowId,
    type,
    execMode: "BATCH",
    deployMode: JOB_TYPE_CLASSIFICATION[type] === "FLINK" ? "FLINK_YARN_PER" : "RUN_LOCAL",
    config: {
      type,
      ...TASK_RETRY_DEFAULTS,
      ...(type === "SHELL" ? { timeout: "60s" } : {}),
    } as JobInfo["config"],
    routeUrl: [],
  };
}
