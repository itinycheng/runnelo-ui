import type { JobTreeNode } from "@/types/job";
import { getJobInfo } from "@/api/job";
import { getJobFlow } from "@/api/jobFlow";

export interface DefinitionLinkTarget {
  kind: "task" | "workflow";
  refId: number;
  workspaceId?: number | undefined;
}

export function parseDefinitionLink(search: string): DefinitionLinkTarget | null {
  const params = new URLSearchParams(search);
  const match = /^(job|flow):([1-9]\d*)$/.exec(params.get("definition") ?? "");
  if (!match) return null;
  const refId = Number(match[2]);
  if (!Number.isSafeInteger(refId)) return null;

  const workspace = params.get("workspace");
  const workspaceId = workspace == null ? undefined : Number(workspace);
  if (workspace != null && (!/^[1-9]\d*$/.test(workspace) || !Number.isSafeInteger(workspaceId))) return null;

  return { kind: match[1] === "job" ? "task" : "workflow", refId, workspaceId };
}

export function studioDefinitionPath(target: DefinitionLinkTarget): string {
  const params = new URLSearchParams();
  params.set("definition", `${target.kind === "task" ? "job" : "flow"}:${String(target.refId)}`);
  if (target.workspaceId != null) params.set("workspace", String(target.workspaceId));
  return `/studio?${params.toString()}`;
}

export function studioDefinitionUrl(target: DefinitionLinkTarget, currentUrl: string): string {
  const url = new URL(currentUrl);
  url.hash = `#${studioDefinitionPath(target)}`;
  return url.toString();
}

/** Resolve a deep link through the existing authenticated definition APIs. */
export async function resolveDefinitionLink(target: DefinitionLinkTarget): Promise<JobTreeNode> {
  const id = `${target.kind === "task" ? "job" : "flow"}:${String(target.refId)}`;
  if (target.kind === "task") {
    const job = await getJobInfo(target.refId);
    if (job.status === "DELETE") throw new Error("Deleted task");
    return {
      id,
      refId: target.refId,
      name: job.name,
      kind: "task",
      jobType: job.type,
      lifecycleStatus: job.status === "ONLINE" ? "ONLINE" : "OFFLINE",
      pid: "",
    };
  }
  const flow = await getJobFlow(target.refId);
  if (flow.status === "DELETE") throw new Error("Deleted workflow");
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
