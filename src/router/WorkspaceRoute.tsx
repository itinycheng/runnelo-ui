import { type ReactNode, useLayoutEffect } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";

import Loading from "@/components/Loading";
import Forbidden from "@/pages/Forbidden";
import { useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { hasPermission } from "@/utils/permission";

import {
  DASHBOARD_PATH,
  NO_WORKSPACE_PATH,
  parseWorkspaceId,
  QUERY_PATH,
  ROOT_PATH,
  STUDIO_PATH,
  workspacePath,
  workspaceRelativePath,
} from "./paths";
import { getRoutePermission } from "./routes";

export function WorkspaceRoute({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams();
  const { pathname } = useLocation();
  const { workspaces, currentId, setCurrent } = useWorkspaceStore();
  const id = parseWorkspaceId(workspaceId);
  const workspace = workspaces.find((item) => item.id === id);
  const validatedId = workspace?.id ?? null;
  const permissions = useAuthPermissions();

  // Scoped pages mount only after the request scope and query keys agree.
  useLayoutEffect(() => {
    setCurrent(validatedId);
  }, [setCurrent, validatedId]);

  if (!workspace) return <Forbidden />;
  if (currentId !== validatedId) return <Loading fullPage />;

  const path = workspaceRelativePath(pathname);
  const permission = getRoutePermission(path);
  if (
    (permission && !hasPermission(permissions, permission)) ||
    (workspace.type === "PERSONAL" && path.toLowerCase() === QUERY_PATH)
  ) {
    return <Forbidden />;
  }
  return children;
}

export function LegacyWorkspaceRoute() {
  const location = useLocation();
  const { pathname, search, hash } = location;
  const state: unknown = location.state;
  const { workspaces, preferredId } = useWorkspaceStore();
  const params = new URLSearchParams(search);
  const workspaceHint = workspaceRelativePath(pathname).toLowerCase() === STUDIO_PATH ? params.get("workspace") : null;
  const id =
    workspaceHint == null
      ? (workspaces.find((workspace) => workspace.id === preferredId) ?? workspaces[0])?.id
      : parseWorkspaceId(workspaceHint);

  if (workspaceHint != null && id == null) return <Forbidden />;
  if (id == null) return <Navigate to={NO_WORKSPACE_PATH} replace />;
  if (workspaceHint != null) params.delete("workspace");
  const query = workspaceHint == null ? search : params.toString();
  const path = pathname === ROOT_PATH ? DASHBOARD_PATH : pathname;
  return <Navigate to={{ pathname: workspacePath(id, path), search: query, hash }} state={state} replace />;
}
