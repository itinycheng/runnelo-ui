import {
  AppstoreOutlined,
  BellOutlined,
  ClusterOutlined,
  DatabaseOutlined,
  FolderOutlined,
  PartitionOutlined,
  SlidersOutlined,
  TableOutlined,
  TagsOutlined,
  TeamOutlined,
  ToolOutlined,
} from "@ant-design/icons";

import type { Permission } from "@/constants/enums";
import type { UserRoles } from "@/types/entities";
import type { Workspace } from "@/types/workspace";
import { computeEffectivePermissions, hasPermission } from "@/utils/permission";

import {
  ADMIN_PATH,
  AUDIT_LOGS_PATH,
  DASHBOARD_PATH,
  MONITOR_PATH,
  NO_WORKSPACE_PATH,
  QUERY_PATH,
  ROOT_PATH,
  RUNS_PATH,
  SHARE_CARD_PATH,
  STUDIO_PATH,
  workspacePath,
  workspaceRelativePath,
} from "./paths";

// Ordered as shown in Admin navigation.
export const adminRoutes = [
  {
    segment: "overview",
    permission: "WORKSPACE_VIEW",
    labelKey: "adminOverview.title",
    Icon: AppstoreOutlined,
    group: null,
  },
  {
    segment: "workspaces",
    permission: "WORKSPACE_VIEW",
    labelKey: "menu.workspaces",
    Icon: PartitionOutlined,
    group: "access",
  },
  { segment: "users", permission: "WORKSPACE_MANAGE", labelKey: "menu.users", Icon: TeamOutlined, group: "access" },
  {
    segment: "resources",
    permission: "TASK_VIEW",
    labelKey: "menu.resources",
    Icon: FolderOutlined,
    group: "resources",
  },
  {
    segment: "datasources",
    permission: "TASK_VIEW",
    labelKey: "menu.dataSources",
    Icon: DatabaseOutlined,
    group: "resources",
  },
  { segment: "catalogs", permission: "TASK_VIEW", labelKey: "menu.catalogs", Icon: TableOutlined, group: "resources" },
  { segment: "tags", permission: "TASK_VIEW", labelKey: "menu.tags", Icon: TagsOutlined, group: "resources" },
  { segment: "params", permission: "TASK_VIEW", labelKey: "menu.customParams", Icon: ToolOutlined, group: "resources" },
  {
    segment: "workers",
    permission: "WORKSPACE_VIEW",
    labelKey: "menu.workers",
    Icon: ClusterOutlined,
    group: "operations",
  },
  {
    segment: "alert-rules",
    permission: "TASK_VIEW",
    labelKey: "menu.alertRules",
    Icon: BellOutlined,
    group: "operations",
  },
  {
    segment: "sys-configs",
    permission: "WORKSPACE_MANAGE",
    labelKey: "menu.systemConfig",
    Icon: SlidersOutlined,
    group: "operations",
  },
] as const;

export type AdminRouteSegment = (typeof adminRoutes)[number]["segment"];

export function adminPath(segment: AdminRouteSegment) {
  return `${ADMIN_PATH}/${segment}`;
}

export interface RouteConfig {
  path: string;
  permission: Permission;
}

/**
 * Frontend path → required Permission, mirroring each page's backend
 * `@RequirePermission` view guard. Admin sub-pages are listed before the
 * `/admin` fallback; getRoutePermission matches the longest path prefix so a
 * sub-page (e.g. `/admin/users`) always wins over the parent fallback.
 */
export const routeConfigs: RouteConfig[] = [
  { path: DASHBOARD_PATH, permission: "WORKSPACE_VIEW" },
  { path: AUDIT_LOGS_PATH, permission: "WORKSPACE_VIEW" },

  { path: STUDIO_PATH, permission: "TASK_VIEW" },
  { path: SHARE_CARD_PATH, permission: "TASK_VIEW" },
  { path: QUERY_PATH, permission: "TASK_VIEW" },
  { path: RUNS_PATH, permission: "TASK_VIEW" },
  { path: MONITOR_PATH, permission: "TASK_VIEW" },

  ...adminRoutes.map(({ segment, permission }) => ({ path: adminPath(segment), permission })),
  { path: ADMIN_PATH, permission: "WORKSPACE_VIEW" },
];

/**
 * Look up the required Permission for a given pathname, using longest-prefix
 * matching so nested routes (e.g. `/admin/users`) take precedence over their
 * parent fallback (`/admin`).
 */
export function getRoutePermission(pathname: string): Permission | undefined {
  // React Router matches these route paths case-insensitively by default.
  const normalizedPath = pathname.toLowerCase();
  let best: RouteConfig | undefined;
  for (const route of routeConfigs) {
    const matches = normalizedPath === route.path || normalizedPath.startsWith(route.path + "/");
    if (matches && (!best || route.path.length > best.path.length)) {
      best = route;
    }
  }
  return best?.permission;
}

export function workspaceSwitchPath(
  pathname: string,
  workspace: Pick<Workspace, "id" | "type">,
  roles: UserRoles = {},
): string {
  const path = workspaceRelativePath(pathname).toLowerCase();
  // Run IDs belong to the workspace being left.
  const next = path.startsWith(`${RUNS_PATH}/`) ? RUNS_PATH : path;
  if (next === ROOT_PATH || next === NO_WORKSPACE_PATH || (next === QUERY_PATH && workspace.type === "PERSONAL")) {
    return workspacePath(workspace.id, DASHBOARD_PATH);
  }

  const permission = getRoutePermission(next);
  const allowed =
    permission === undefined || hasPermission(computeEffectivePermissions(roles, workspace.id), permission);
  return workspacePath(workspace.id, allowed ? next : DASHBOARD_PATH);
}
