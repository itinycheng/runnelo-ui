import { Button, Result } from "antd";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/stores/authStore";
import { isNonEmptyString } from "@/utils/isNonEmptyString";
import { LOGIN_PATH } from "@/router/paths";

export default function NoWorkspace() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    const redirectUrl = await logout();
    if (isNonEmptyString(redirectUrl)) window.location.assign(redirectUrl);
    else void navigate(LOGIN_PATH, { replace: true });
  };

  return (
    <Result
      status="warning"
      title={t("workspace.noWorkspaceTitle")}
      subTitle={t("workspace.noWorkspaceDescription")}
      extra={<Button onClick={() => void handleLogout()}>{t("user.logout")}</Button>}
    />
  );
}
