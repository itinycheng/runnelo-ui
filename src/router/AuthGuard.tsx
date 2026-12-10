import { useEffect, useState } from "react";
import { Button, Result } from "antd";
import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore, useAuthPermissions } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import Loading from "@/components/Loading";
import { hasPermission } from "@/utils/permission";
import type { Permission } from "@/constants/enums";
import { getRoutePermission } from "./routes";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

export interface AuthGuardProps {
  children: React.ReactNode;
  requiredPermission?: Permission;
}

/** Validate a saved session and workspace before mounting protected routes. */
export default function AuthGuard({ children, requiredPermission }: AuthGuardProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const workspaceId = useWorkspaceStore((s) => s.currentId);
  const effectivePermissions = useAuthPermissions();
  const [attempt, setAttempt] = useState(0);
  const [failedAttempt, setFailedAttempt] = useState<number>();

  useEffect(() => {
    if (!isNonEmptyString(token) || isAuthenticated) return;
    let active = true;
    void restoreSession().catch(() => {
      if (active) setFailedAttempt(attempt);
    });
    return () => {
      active = false;
    };
  }, [attempt, isAuthenticated, restoreSession, token]);

  if (!isNonEmptyString(token)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (!isAuthenticated) {
    return failedAttempt === attempt ? (
      <Result
        status="error"
        title={t("login.sessionRestoreFailed")}
        extra={
          <Button
            onClick={() => {
              setAttempt(attempt + 1);
            }}
          >
            {t("common.retry")}
          </Button>
        }
      />
    ) : (
      <Loading fullPage />
    );
  }

  if (location.pathname === "/no-workspace") {
    return workspaceId == null ? <>{children}</> : <Navigate to="/dashboard" replace />;
  }
  if (workspaceId == null) return <Navigate to="/no-workspace" replace />;

  const permission = requiredPermission ?? getRoutePermission(location.pathname);
  if (permission && !hasPermission(effectivePermissions, permission)) {
    return <Navigate to="/403" replace />;
  }

  return <>{children}</>;
}
