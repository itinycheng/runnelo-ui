/**
 * Router-internal application paths. The app uses HashRouter and `navigate()`,
 * so these paths never include the leading `#` of the browser URL or an origin.
 */
export const ROOT_PATH = "/";
export const LOGIN_PATH = "/login";
export const NO_WORKSPACE_PATH = "/no-workspace";
export const FORBIDDEN_PATH = "/403";
export const DASHBOARD_PATH = "/dashboard";
export const STUDIO_PATH = "/studio";
export const SHARE_CARD_PATH = "/share-card";
export const QUERY_PATH = "/query";
export const RUNS_PATH = "/runs";
export const AUDIT_LOGS_PATH = "/audit-logs";
export const MONITOR_PATH = "/monitor";
export const ADMIN_PATH = "/admin";

export const WORKSPACE_ROUTE = "/w/:workspaceId";

export function workspacePath(workspaceId: number | null | undefined, path: string): string {
  return workspaceId == null ? path : `/w/${String(workspaceId)}${path}`;
}

export function parseWorkspaceId(value: string | null | undefined): number | null {
  if (value == null || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export function workspaceRelativePath(pathname: string): string {
  return pathname.replace(/^\/w\/[^/]+(?=\/|$)/i, "").replace(/\/+$/, "") || ROOT_PATH;
}
