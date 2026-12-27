import { getJobInfo } from "@/api/job";
import { getJobFlow } from "@/api/jobFlow";
import { isRunnableFlowStatus } from "@/constants/enums";
import type { JobFlow, JobInfo } from "@/types/entities";
import { isRecord } from "@/utils/isRecord";
import { http } from "@/utils/request";

export interface CanvasTaskRunContext {
  workflowId: number;
  vertexId: string;
  pendingPlacement: boolean;
}

export class TaskRunUnavailable extends Error {
  constructor(readonly reason: "runNeedsPlacement" | "runNeedsOnline" | "runNeedsRestore" | "runTaskNeedsOnline") {
    super(reason);
  }
}

async function checkPersistedTaskStatus(id: number) {
  const current = await getJobInfo(id);
  if (current.status === "DELETE") throw new TaskRunUnavailable("runNeedsRestore");
  if (current.status !== "ONLINE") throw new TaskRunUnavailable("runTaskNeedsOnline");
}

export async function resolveTaskRunTarget(task: JobInfo, canvas?: CanvasTaskRunContext) {
  const { id, flowId } = task;
  if (id == null || flowId == null || (canvas && (canvas.pendingPlacement || canvas.workflowId !== flowId))) {
    throw new TaskRunUnavailable("runNeedsPlacement");
  }
  if (task.status === "DELETE" || task.status === "OFFLINE") {
    await checkPersistedTaskStatus(id);
  }
  const flow = await getJobFlow(flowId, { suppressErrorToast: true });
  if (!isRecord(flow) || flow.id !== flowId) throw new TaskRunUnavailable("runNeedsPlacement");
  if (!isRunnableFlowStatus(flow.status)) {
    throw new TaskRunUnavailable("runNeedsOnline");
  }
  return { flowId, startJobId: resolveStartId(flow, id, canvas) };
}

function resolveStartId(flow: JobFlow, jobId: number, canvas?: CanvasTaskRunContext) {
  const graph = flow.flow;
  const matches =
    graph && "vertices" in graph
      ? graph.vertices.filter((vertex) => vertex.jobId === jobId && (!canvas || String(vertex.id) === canvas.vertexId))
      : [];
  const [match] = matches;
  if (matches.length !== 1 || match === undefined) throw new TaskRunUnavailable("runNeedsPlacement");
  return match.id;
}

/** The legacy scheduler acknowledges the workflow ID. Job runs are created asynchronously. */
export async function submitTaskRun({ flowId, startJobId }: Awaited<ReturnType<typeof resolveTaskRunTarget>>) {
  const acknowledgedFlowId = await http.post<number>(
    `/jobFlow/schedule/runOnce/${String(flowId)}`,
    { config: { strategy: "ONLY_CUR_JOB", startJobId } },
    { suppressErrorToast: true },
  );
  if (acknowledgedFlowId !== flowId) throw new Error("Unexpected workflow ID in run acknowledgement");
}
