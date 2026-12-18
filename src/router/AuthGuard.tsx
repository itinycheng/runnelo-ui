import { Button, Result } from "antd";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router-dom";

import Loading from "@/components/Loading";
import { useAuthStore } from "@/stores/authStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import { LOGIN_PATH } from "./paths";

export interface AuthGuardProps {
  children: React.ReactNode;
}

/** Validate a saved session before mounting protected routes. */
export default function AuthGuard({ children }: AuthGuardProps) {
  const location = useLocation();
  const { t } = useTranslation();
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const restoreSession = useAuthStore((s) => s.restoreSession);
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
    return <Navigate to={LOGIN_PATH} state={{ from: location }} replace />;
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

  return <>{children}</>;
}
