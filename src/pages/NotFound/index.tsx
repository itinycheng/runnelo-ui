import { Button, Result } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { DASHBOARD_PATH } from "@/router/paths";

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Result
      status="404"
      title="404"
      subTitle={t("notFound.subtitle")}
      extra={
        <Button type="primary" onClick={() => navigate(DASHBOARD_PATH)}>
          {t("notFound.backHome")}
        </Button>
      }
    />
  );
}
