import {
  AppstoreOutlined,
  BellOutlined,
  ClusterOutlined,
  DatabaseOutlined,
  FolderOutlined,
  SlidersOutlined,
  TableOutlined,
  TagsOutlined,
  TeamOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import type { Permission } from "@/constants/enums";

export const ADMIN_PATH = "/admin";

// Shared by route registration, permission checks, and the Header menu.
export const adminRoutes = [
  { segment: "resources", permission: "TASK_VIEW", labelKey: "menu.resources", Icon: FolderOutlined },
  { segment: "datasources", permission: "TASK_VIEW", labelKey: "menu.dataSources", Icon: DatabaseOutlined },
  { segment: "catalogs", permission: "TASK_VIEW", labelKey: "menu.catalogs", Icon: TableOutlined },
  { segment: "workers", permission: "WORKSPACE_VIEW", labelKey: "menu.workers", Icon: ClusterOutlined },
  { segment: "tags", permission: "TASK_VIEW", labelKey: "menu.tags", Icon: TagsOutlined },
  { segment: "sys-configs", permission: "WORKSPACE_MANAGE", labelKey: "menu.systemConfig", Icon: SlidersOutlined },
  { segment: "users", permission: "WORKSPACE_MANAGE", labelKey: "menu.users", Icon: TeamOutlined },
  { segment: "alert-rules", permission: "TASK_VIEW", labelKey: "menu.alertRules", Icon: BellOutlined },
  { segment: "workspaces", permission: "WORKSPACE_VIEW", labelKey: "menu.workspaces", Icon: AppstoreOutlined },
  { segment: "params", permission: "TASK_VIEW", labelKey: "menu.customParams", Icon: ToolOutlined },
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
  { path: "/dashboard", permission: "WORKSPACE_VIEW" },
  { path: "/audit-logs", permission: "WORKSPACE_VIEW" },

  { path: "/studio", permission: "TASK_VIEW" },
  { path: "/jobs", permission: "TASK_VIEW" },
  { path: "/workflow", permission: "TASK_VIEW" },
  { path: "/query", permission: "TASK_VIEW" },
  { path: "/runs", permission: "TASK_VIEW" },
  { path: "/monitor", permission: "TASK_VIEW" },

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
