import { getJobInfo } from "@/api/job";
import { getJobFlow } from "@/api/jobFlow";
import { STUDIO_PATH, workspacePath } from "@/router/paths";
import type { JobTreeNode } from "@/types/job";

export interface DefinitionLinkTarget {
  kind: "task" | "workflow";
  refId: number;
  workspaceId?: number | undefined;
}

export function parseDefinitionLink(search: string): Omit<DefinitionLinkTarget, "workspaceId"> | null {
  const params = new URLSearchParams(search);
  const match = /^(job|flow):([1-9]\d*)$/.exec(params.get("definition") ?? "");
  if (!match) return null;
  const refId = Number(match[2]);
  if (!Number.isSafeInteger(refId)) return null;

  return { kind: match[1] === "job" ? "task" : "workflow", refId };
}

export function studioDefinitionPath(target: DefinitionLinkTarget): string {
  const params = new URLSearchParams();
  params.set("definition", `${target.kind === "task" ? "job" : "flow"}:${String(target.refId)}`);
  return `${workspacePath(target.workspaceId, STUDIO_PATH)}?${params.toString()}`;
}

/** Resolve a deep link through the existing authenticated definition APIs. */
export async function resolveDefinitionLink(target: DefinitionLinkTarget): Promise<JobTreeNode> {
  const id = `${target.kind === "task" ? "job" : "flow"}:${String(target.refId)}`;
  if (target.kind === "task") {
    const job = await getJobInfo(target.refId);
    return {
      id,
      refId: target.refId,
      name: job.name,
      kind: "task",
      jobType: job.type,
      lifecycleStatus: job.status ?? "OFFLINE",
      pid: "",
    };
  }
  const flow = await getJobFlow(target.refId);
  return {
    id,
    refId: target.refId,
    name: flow.name,
    kind: "workflow",
    lifecycleStatus: flow.status,
    tags: flow.tags,
    pid: "",
  };
}
