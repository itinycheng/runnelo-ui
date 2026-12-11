import { type ComponentType, lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import Loading from "@/components/Loading";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";
import MainLayout from "@/layouts/MainLayout";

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
  STUDIO_PATH,
} from "./paths";
import { adminPath, adminRoutes, type AdminRouteSegment } from "./routes";

const Forbidden = lazy(() => import("../pages/Forbidden"));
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

export default function AppRouter() {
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

        {/* Protected routes with layout */}
        <Route
          element={
            <AuthGuard>
              <MainLayout />
            </AuthGuard>
          }
        >
          <Route index element={<Navigate to={DASHBOARD_PATH} replace />} />
          <Route path={DASHBOARD_PATH} element={<Dashboard />} />
          <Route path={STUDIO_PATH} element={<StudioPage />} />
          <Route path={QUERY_PATH} element={<QueryConsole />} />
          <Route path={ADMIN_PATH} element={<AdminPage />}>
            <Route index element={<Navigate to={adminPath("overview")} replace />} />
            {adminRoutes.map(({ segment }) => {
              const Page = adminPages[segment];
              return <Route key={segment} path={segment} element={<Page />} />;
            })}
          </Route>
          <Route path={AUDIT_LOGS_PATH} element={<AuditLogList />} />
          <Route path={`${RUNS_PATH}/:runId?`} element={<RunsPage />} />
          <Route path={MONITOR_PATH} element={<Navigate to={adminPath("alert-rules")} replace />} />
        </Route>

        {/* 404 catch-all */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
