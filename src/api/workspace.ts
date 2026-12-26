import type { IPage, PaginatedResponse, PaginationParams } from "@/types/common";
import { ipageToPaginated, toPageParams } from "@/types/common";
import type { Workspace } from "@/types/workspace";
import { http } from "@/utils/request";

/** Full list (unpaginated) for the header switcher. */
export function getAllWorkspaces(token?: string, suppressErrorToast = false): Promise<Workspace[]> {
  return http.get<Workspace[]>("/workspace/list", { sessionToken: token, suppressErrorToast, unscoped: true });
}

export function getWorkspaces(params?: PaginationParams): Promise<PaginatedResponse<Workspace>> {
  return http.get<IPage<Workspace>>("/workspace/page", { params: toPageParams(params) }).then(ipageToPaginated);
}

export type WorkspaceFields = Pick<Workspace, "name" | "description" | "status" | "config">;

export function createWorkspace(data: WorkspaceFields): Promise<Workspace> {
  return http.post<Workspace>("/workspace/create", data);
}

export function updateWorkspace(
  id: number,
  data: Pick<WorkspaceFields, "name"> & Partial<Omit<WorkspaceFields, "name">>,
): Promise<Workspace> {
  return http.post<Workspace>("/workspace/update", { ...data, id });
}

export function deleteWorkspace(id: number): Promise<boolean> {
  return http.get<boolean>(`/workspace/delete/${String(id)}`);
}
