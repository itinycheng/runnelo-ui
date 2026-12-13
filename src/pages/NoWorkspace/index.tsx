import { Button, Flex, Result } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import { LOGIN_PATH } from "@/router/paths";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

export default function NoWorkspace() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const hasWorkspaces = useWorkspaceStore((state) => state.workspaces.length > 0);

  const handleLogout = async () => {
    const redirectUrl = await logout();
    if (isNonEmptyString(redirectUrl)) window.location.assign(redirectUrl);
    else void navigate(LOGIN_PATH, { replace: true });
  };

  return (
    <Result
      status="warning"
      title={t(hasWorkspaces ? "workspace.selectWorkspace" : "workspace.noWorkspaceTitle")}
      subTitle={hasWorkspaces ? undefined : t("workspace.noWorkspaceDescription")}
      extra={
        <Flex justify="center" gap={8}>
          {hasWorkspaces && <WorkspaceSwitcher />}
          <Button onClick={() => void handleLogout()}>{t("user.logout")}</Button>
        </Flex>
      }
    />
  );
}
