import { Button, Flex, Typography } from "antd";
import { useTranslation } from "react-i18next";

export default function PickerLoadError({ refetch, message }: { refetch: () => Promise<unknown>; message?: string }) {
  const { t } = useTranslation();
  return (
    <Flex wrap align="center" gap={4}>
      <Typography.Text type="danger" className="app-meta-text" role="status">
        {message ?? t("picker.optionsUnavailable")}
      </Typography.Text>
      <Button type="link" size="small" onClick={() => void refetch()}>
        {t("common.retry")}
      </Button>
    </Flex>
  );
}
