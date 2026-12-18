import "./MainLayout.css";

import {
  DashboardOutlined,
  HistoryOutlined,
  MenuOutlined,
  PartitionOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { type MenuDataItem, ProLayout, type ProLayoutProps } from "@ant-design/pro-components";
import { Button, ConfigProvider, Space, type ThemeConfig, Typography } from "antd";
import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet, useLocation } from "react-router-dom";

import BrandLogo from "@/components/BrandLogo";
import { EnvironmentHeader, EnvironmentWatermark } from "@/components/EnvironmentIdentity";
import LangSwitcher from "@/components/LangSwitcher";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import UserAvatar from "@/components/UserAvatar";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import { APP } from "@/config";
import {
  PAGE_PADDING,
  SIDEBAR_HEADER_HEIGHT,
  SIDEBAR_ICON_SIZE,
  SIDEBAR_ITEM_SIZE,
  SIDEBAR_PADDING,
  SIDEBAR_RAIL_WIDTH,
  SIDEBAR_WIDTH,
} from "@/constants/layout";
import {
  ADMIN_PATH,
  DASHBOARD_PATH,
  QUERY_PATH,
  ROOT_PATH,
  RUNS_PATH,
  STUDIO_PATH,
  workspacePath,
  workspaceRelativePath,
} from "@/router/paths";
import { adminPath, adminRoutes, getRoutePermission } from "@/router/routes";
import { useAuthPermissions } from "@/stores/authStore";
import { useThemeStore } from "@/stores/themeStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { APP_APPEARANCE, APP_HEADER_HEIGHT, appThemes } from "@/theme";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { hasPermission } from "@/utils/permission";

type TFunc = (key: string) => string;

type LayoutRoute = NonNullable<ProLayoutProps["route"]>;
type LayoutRouteItem = NonNullable<LayoutRoute["children"]>[number];
const adminGroups = ["access", "resources", "operations"] as const;
const ADMIN_MENU_GROUP_PREFIX = `${ADMIN_PATH}/menu-group/`;

const headerActionTheme: ThemeConfig = {
  components: { Button: { onlyIconSize: 16 } },
};

/** Sidebar metrics exposed to CSS so components share one source of truth. */
const SIDEBAR_CSS_VARS = {
  "--app-sidebar-rail-width": `${String(SIDEBAR_RAIL_WIDTH)}px`,
  "--app-sidebar-item-size": `${String(SIDEBAR_ITEM_SIZE)}px`,
  "--app-sidebar-icon-size": `${String(SIDEBAR_ICON_SIZE)}px`,
  "--app-sidebar-header-height": `${String(SIDEBAR_HEADER_HEIGHT)}px`,
  "--app-sidebar-padding": `${String(SIDEBAR_PADDING)}px`,
} as CSSProperties;

const SIDER_MENU_CONFIG = { collapsedWidth: SIDEBAR_RAIL_WIDTH };

function HeaderActions() {
  return (
    <ConfigProvider theme={headerActionTheme}>
      <Space size={4}>
        <ThemeSwitcher />
        <LangSwitcher />
        <UserAvatar />
      </Space>
    </ConfigProvider>
  );
}

/**
 * Recursively drop menu items the current user lacks the route's Permission
 * for. Parent groups (e.g. "Admin") are kept as long as at least one child
 * survives — group visibility follows its children, not its own bare route.
 */
function filterMenuByPermission(
  items: LayoutRouteItem[] | undefined,
  effective: ReturnType<typeof useAuthPermissions>,
): LayoutRouteItem[] | undefined {
  if (!items) return items;
  const filtered = items
    .map((item): LayoutRouteItem | null => {
      if (item.children && item.children.length > 0) {
        const children = filterMenuByPermission(item.children, effective);
        if (!children || children.length === 0) return null;
        return { ...item, children };
      }
      const path: unknown = item["path"];
      const permission = typeof path === "string" && path.length > 0 ? getRoutePermission(path) : undefined;
      if (permission && !hasPermission(effective, permission)) return null;
      return item;
    })
    .filter((item): item is LayoutRouteItem => item !== null);
  return filtered;
}

function buildAdminMenuItem({ segment, labelKey, Icon }: (typeof adminRoutes)[number], t: TFunc): LayoutRouteItem {
  return { path: adminPath(segment), name: t(labelKey), icon: <Icon aria-hidden /> };
}

function buildLayoutRoutes(t: TFunc): LayoutRoute {
  return {
    path: ROOT_PATH,
    children: [
      { path: DASHBOARD_PATH, name: t("menu.dashboard"), icon: <DashboardOutlined /> },
      { path: STUDIO_PATH, name: t("menu.studio"), icon: <PartitionOutlined /> },
      { path: RUNS_PATH, name: t("menu.runs"), icon: <HistoryOutlined /> },
      {
        path: ADMIN_PATH,
        name: t("menu.admin"),
        icon: <SettingOutlined />,
        children: [
          ...adminRoutes.filter(({ group }) => group === null).map((route) => buildAdminMenuItem(route, t)),
          ...adminGroups.map((group) => ({
            path: `${ADMIN_MENU_GROUP_PREFIX}${group}`,
            // ProLayout filters unnamed groups out of its sidebar data.
            name: group,
            children: adminRoutes.filter((route) => route.group === group).map((route) => buildAdminMenuItem(route, t)),
          })),
        ],
      },
    ],
  };
}

function getSiderMenuData(items: MenuDataItem[], isAdminPage: boolean): MenuDataItem[] {
  return items.flatMap((item) => {
    // The mobile drawer receives the full menu tree. Keep Admin pages at the same depth as the desktop sidebar.
    if (item.path !== ADMIN_PATH || item.children == null || item.children.length === 0) return [item];
    return isAdminPage ? item.children : [{ ...item, children: undefined }];
  });
}

function currentTopLevelMenuName(route: ProLayoutProps["route"], pathname: string): string | undefined {
  const item = route?.children?.find((candidate) => {
    const path: unknown = candidate["path"];
    return typeof path === "string" && path.length > 0 && (pathname === path || pathname.startsWith(`${path}/`));
  });
  return typeof item?.["name"] === "string" ? item["name"] : undefined;
}

function renderHeaderTitle(logoColor?: string) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <BrandLogo color={logoColor} height={26} />
      <EnvironmentHeader />
      {/* Workspace scopes everything below it — a "brand / workspace" breadcrumb reads it as context. */}
      <WorkspaceSwitcher breadcrumb />
      {/* Trailing slash closes the brand+workspace context cluster off from the nav menu. */}
      <span style={{ color: "var(--ant-color-split)", fontSize: 18, fontWeight: 300, userSelect: "none" }}>/</span>
    </div>
  );
}

function MobileNavigationButton({
  collapsed,
  onCollapse,
  currentPageName,
  t,
}: {
  collapsed: boolean;
  onCollapse?: ((next: boolean) => void) | undefined;
  currentPageName?: string | undefined;
  t: TFunc;
}) {
  const actionLabel = t(collapsed ? "nav.openNavigation" : "nav.closeNavigation");
  return (
    <Button
      type="text"
      size="small"
      icon={<MenuOutlined aria-hidden />}
      aria-label={isNonEmptyString(currentPageName) ? `${actionLabel}: ${currentPageName}` : actionLabel}
      aria-expanded={!collapsed}
      onClick={() => onCollapse?.(!collapsed)}
    >
      {currentPageName}
    </Button>
  );
}

function responsiveHeaderContent(
  props: { isMobile?: boolean; collapsed?: boolean; onCollapse?: (next: boolean) => void },
  defaultDom: ReactNode,
  t: TFunc,
  currentPageName?: string,
): ReactNode {
  return props.isMobile === true ? (
    <MobileNavigationButton
      collapsed={!(props.collapsed !== true)}
      onCollapse={props.onCollapse}
      currentPageName={currentPageName}
      t={t}
    />
  ) : (
    <div className="app-header-menu">{defaultDom}</div>
  );
}

function layoutWrapperStyle(selectionIndicator: string): CSSProperties {
  return {
    height: "100vh",
    "--app-selection-indicator": selectionIndicator,
    ...SIDEBAR_CSS_VARS,
  } as CSSProperties;
}

function DashboardFooter() {
  const { t } = useTranslation();
  return (
    <Typography.Text type="secondary" style={{ textAlign: "center" }}>
      {t("app.footer", { year: new Date().getFullYear(), version: APP.version, appName: APP.name })}
    </Typography.Text>
  );
}

function layoutContentStyle(isDashboard: boolean): React.CSSProperties {
  return {
    display: "flex",
    flexDirection: "column" as const,
    height: isDashboard
      ? `calc(100vh - ${String(APP_HEADER_HEIGHT)}px - 28px)`
      : `calc(100vh - ${String(APP_HEADER_HEIGHT)}px)`,
    overflow: "hidden",
    padding: 0,
    margin: 0,
  };
}

export default function MainLayout() {
  const location = useLocation();
  const { t } = useTranslation();
  const pathname = workspaceRelativePath(location.pathname).toLowerCase();
  const isAdminPage = pathname === ADMIN_PATH || pathname.startsWith(`${ADMIN_PATH}/`);
  const isWorkbench = [STUDIO_PATH, QUERY_PATH].some((path) => pathname.startsWith(path));
  const isDashboard = pathname === DASHBOARD_PATH || pathname === ROOT_PATH;
  const title = t("app.title", { appName: APP.name });

  const effectivePermissions = useAuthPermissions();
  const currentWorkspaceId = useWorkspaceStore((state) => state.currentId);
  const appearance = useThemeStore((state) => state.appearance);
  const { palette, layoutTokens } = appThemes[appearance];

  const layoutRoutes = buildLayoutRoutes(t);
  const filteredRoutes = {
    ...layoutRoutes,
    children: filterMenuByPermission(layoutRoutes.children, effectivePermissions) ?? [],
  };
  const currentPageName = currentTopLevelMenuName(filteredRoutes, pathname);

  return (
    <div id="pro-layout-wrapper" data-admin-layout={isAdminPage} style={layoutWrapperStyle(palette.selectionIndicator)}>
      <ProLayout
        title={title}
        logo={false}
        headerTitleRender={() => renderHeaderTitle(appearance === APP_APPEARANCE.LIGHT ? undefined : palette.ink)}
        headerContentRender={(props, defaultDom) => responsiveHeaderContent(props, defaultDom, t, currentPageName)}
        layout="mix"
        splitMenus
        fixedHeader
        token={layoutTokens}
        location={{ pathname }}
        route={filteredRoutes}
        siderMenuType="group"
        siderWidth={SIDEBAR_WIDTH}
        menu={SIDER_MENU_CONFIG}
        postMenuData={(items = []) => getSiderMenuData(items, isAdminPage)}
        subMenuItemRender={(item, dom) => (item.path?.startsWith(ADMIN_MENU_GROUP_PREFIX) === true ? null : dom)}
        menuItemRender={(item, dom, { isMobile }) =>
          isNonEmptyString(item.path) ? (
            <Link
              to={workspacePath(currentWorkspaceId, item.path)}
              aria-label={typeof item.name === "string" ? item.name : undefined}
              aria-current={pathname === item.path ? "page" : undefined}
              onClick={isMobile === true ? item.onClick : undefined}
              onFocus={(event) => {
                if (typeof event.currentTarget.scrollIntoView === "function") {
                  event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                }
              }}
            >
              {dom}
            </Link>
          ) : (
            dom
          )
        }
        actionsRender={() => [<HeaderActions key="header-actions" />]}
        footerRender={isDashboard ? () => <DashboardFooter /> : false}
        contentStyle={layoutContentStyle(isDashboard)}
      >
        <div
          id="page-container-wrapper"
          data-content-surface={isDashboard || isWorkbench ? "layout" : "container"}
          style={{
            flex: 1,
            minHeight: 0,
            overflow: isWorkbench ? "hidden" : "auto",
            padding: isWorkbench ? 0 : PAGE_PADDING,
          }}
        >
          <Outlet key={currentWorkspaceId ?? "no-workspace"} />
          <EnvironmentWatermark />
        </div>
      </ProLayout>
    </div>
  );
}
