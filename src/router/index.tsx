import { type ComponentType, lazy, Suspense, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import Loading from "@/components/Loading";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import MainLayout from "@/layouts/MainLayout";
import Forbidden from "@/pages/Forbidden";
import { readSsoCallback } from "@/pages/Login/sso";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import AuthGuard from "./AuthGuard";
import {
  ADMIN_PATH,
  AUDIT_LOGS_PATH,
  DASHBOARD_PATH,
  FORBIDDEN_PATH,
  LOGIN_PATH,
  MONITOR_PATH,
  NO_WORKSPACE_PATH,
  QUERY_PATH,
  RUNS_PATH,
  SHARE_CARD_PATH,
  STUDIO_PATH,
  WORKSPACE_ROUTE,
} from "./paths";
import { adminRoutes, type AdminRouteSegment } from "./routes";
import { LegacyWorkspaceRoute, WorkspaceRoute } from "./WorkspaceRoute";

const NotFound = lazy(() => import("../pages/NotFound"));
const Login = lazy(() => import("../pages/Login"));
const NoWorkspace = lazy(() => import("../pages/NoWorkspace"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const StudioPage = lazy(() => import("../pages/Studio"));
const AdminPage = lazy(() => import("../pages/Admin"));
const AuditLogList = lazy(() => import("../pages/Admin/AuditLogList"));
const QueryConsole = lazy(() => import("../pages/Query/QueryConsole"));
const RunsPage = lazy(() => import("../pages/Runs"));
const ShareCardPage = lazy(() => import("../pages/ShareCard"));

const adminPages = {
  overview: lazy(() => import("../pages/Admin/Overview")),
  resources: lazy(() => import("../pages/Admin/ResourceList")),
  datasources: lazy(() => import("../pages/Admin/DataSourceList")),
  catalogs: lazy(() => import("../pages/Admin/CatalogList")),
  workers: lazy(() => import("../pages/Admin/WorkerList")),
  tags: lazy(() => import("../pages/Admin/TagList")),
  "sys-configs": lazy(() => import("../pages/Admin/SysConfigList")),
  users: lazy(() => import("../pages/Admin/UserList")),
  "alert-rules": lazy(() => import("../pages/Admin/AlertRuleList")),
  workspaces: lazy(() => import("../pages/Admin/WorkspaceList")),
  params: lazy(() => import("../pages/Admin/CustomParamList")),
} satisfies Record<AdminRouteSegment, ComponentType>;

function WorkspaceShareCard() {
  return (
    <AuthGuard>
      <WorkspaceRoute>
        <ShareCardPage />
      </WorkspaceRoute>
    </AuthGuard>
  );
}

export default function AppRouter() {
  const location = useLocation();
  useLayoutEffect(() => {
    if (!/^\/w\/[^/]+/i.test(location.pathname)) useWorkspaceStore.getState().setCurrent(null);
  }, [location.pathname]);
  if (location.pathname !== LOGIN_PATH && readSsoCallback(window.location.search)) {
    return <Navigate to={LOGIN_PATH} state={{ from: location }} replace />;
  }
  return (
    <Suspense fallback={<Loading fullPage />}>
      <Routes>
        {/* Public routes */}
        <Route path={LOGIN_PATH} element={<Login />} />
        <Route
          path={NO_WORKSPACE_PATH}
          element={
            <AuthGuard>
              <NoWorkspace />
            </AuthGuard>
          }
        />
        <Route path={FORBIDDEN_PATH} element={<Forbidden />} />
        {USE_MOCK_DEFINITION_GROUPS && <Route path="/share-preview/:kind/:id" element={<ShareCardPage />} />}
        <Route path={`${WORKSPACE_ROUTE}${SHARE_CARD_PATH}/:kind/:id`} element={<WorkspaceShareCard />} />

        <Route
          path={WORKSPACE_ROUTE}
          element={
            <AuthGuard>
              <WorkspaceRoute>
                <Suspense fallback={<Loading fullPage />}>
                  <MainLayout />
                </Suspense>
              </WorkspaceRoute>
            </AuthGuard>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path={DASHBOARD_PATH.slice(1)} element={<Dashboard />} />
          <Route path={STUDIO_PATH.slice(1)} element={<StudioPage />} />
          <Route path={QUERY_PATH.slice(1)} element={<QueryConsole />} />
          <Route path={ADMIN_PATH.slice(1)} element={<AdminPage />}>
            <Route index element={<Navigate to="overview" replace />} />
            {adminRoutes.map(({ segment }) => {
              const Page = adminPages[segment];
              return <Route key={segment} path={segment} element={<Page />} />;
            })}
          </Route>
          <Route path={AUDIT_LOGS_PATH.slice(1)} element={<AuditLogList />} />
          <Route path={`${RUNS_PATH.slice(1)}/:runId?`} element={<RunsPage />} />
          <Route path={MONITOR_PATH.slice(1)} element={<Navigate to="../admin/alert-rules" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        {[
          "/",
          DASHBOARD_PATH,
          STUDIO_PATH,
          QUERY_PATH,
          `${ADMIN_PATH}/*`,
          AUDIT_LOGS_PATH,
          `${RUNS_PATH}/:runId?`,
          MONITOR_PATH,
        ].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <AuthGuard>
                <LegacyWorkspaceRoute />
              </AuthGuard>
            }
          />
        ))}

        {/* 404 catch-all */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
