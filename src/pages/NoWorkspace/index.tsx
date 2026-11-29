import { Button, Result } from "antd";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/stores/authStore";

export default function NoWorkspace() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    const redirectUrl = await logout();
    if (redirectUrl) window.location.assign(redirectUrl);
    else void navigate("/login", { replace: true });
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
