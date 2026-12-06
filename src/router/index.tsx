import { lazy, Suspense, type ComponentType } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import AuthGuard from "./AuthGuard";
import { ADMIN_PATH, adminPath, adminRoutes, type AdminRouteSegment } from "./routes";
import MainLayout from "../layouts/MainLayout";
import Loading from "@/components/Loading";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";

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
        <Route path="/login" element={<Login />} />
        <Route
          path="/no-workspace"
          element={
            <AuthGuard>
              <NoWorkspace />
            </AuthGuard>
          }
        />
        <Route path="/403" element={<Forbidden />} />
        {USE_MOCK_DEFINITION_GROUPS && <Route path="/share-preview/:kind/:id" element={<ShareCardPage />} />}

        {/* Protected routes with layout */}
        <Route
          element={
            <AuthGuard>
              <MainLayout />
            </AuthGuard>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/jobs" element={<Navigate to="/studio" replace />} />
          <Route path="/workflow" element={<Navigate to="/studio" replace />} />
          <Route path="/query" element={<QueryConsole />} />
          <Route path={ADMIN_PATH} element={<AdminPage />}>
            <Route index element={<Navigate to={adminPath("overview")} replace />} />
            {adminRoutes.map(({ segment }) => {
              const Page = adminPages[segment];
              return <Route key={segment} path={segment} element={<Page />} />;
            })}
          </Route>
          <Route path="/audit-logs" element={<AuditLogList />} />
          <Route path="/runs/:runId?" element={<RunsPage />} />
          <Route path="/monitor" element={<Navigate to={adminPath("alert-rules")} replace />} />
        </Route>

        {/* 404 catch-all */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
