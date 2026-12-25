import { adaptBackendTimestamps, type BackendTimestampFields } from "@/api/legacy/contracts";
import type { IPage, PaginatedResponse, PaginationParams } from "@/types/common";
import { ipageToPaginated, toPageParams } from "@/types/common";
import type { Workspace } from "@/types/workspace";
import { http } from "@/utils/request";

/** Full list (unpaginated) for the header switcher. */
export function getAllWorkspaces(token?: string, suppressErrorToast = false): Promise<Workspace[]> {
  return http
    .get<
      Array<Workspace & BackendTimestampFields>
    >("/workspace/list", { sessionToken: token, suppressErrorToast, unscoped: true })
    .then((rows) => rows.map(adaptBackendTimestamps));
}

export function getWorkspaces(params?: PaginationParams): Promise<PaginatedResponse<Workspace>> {
  return http
    .get<IPage<Workspace & BackendTimestampFields>>("/workspace/page", { params: toPageParams(params) })
    .then((page) => ipageToPaginated({ ...page, records: page.records.map(adaptBackendTimestamps) }));
}

export type WorkspaceFields = Pick<Workspace, "name" | "description" | "status" | "config">;

export function createWorkspace(data: WorkspaceFields): Promise<Workspace> {
  return http.post<Workspace & BackendTimestampFields>("/workspace/create", data).then(adaptBackendTimestamps);
}

export function updateWorkspace(
  id: number,
  data: Pick<WorkspaceFields, "name"> & Partial<Omit<WorkspaceFields, "name">>,
): Promise<Workspace> {
  return http
    .post<Workspace & BackendTimestampFields>("/workspace/update", { ...data, id })
    .then(adaptBackendTimestamps);
}

export function deleteWorkspace(id: number): Promise<boolean> {
  return http.get<boolean>(`/workspace/delete/${String(id)}`);
}
