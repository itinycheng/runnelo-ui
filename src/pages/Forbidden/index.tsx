import { Button, Result } from "antd";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { DASHBOARD_PATH } from "@/router/paths";

export default function Forbidden() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Result
      status="403"
      title="403"
      subTitle={t("forbidden.subtitle")}
      extra={
        <Button type="primary" onClick={() => navigate(DASHBOARD_PATH)}>
          {t("forbidden.backHome")}
        </Button>
      }
    />
  );
}
