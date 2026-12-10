import { cloneElement, useId, type AriaAttributes, type ReactElement } from "react";
import { ReloadOutlined } from "@ant-design/icons";
import { Button, Flex, Form, Tooltip, Typography } from "antd";
import { useTranslation } from "react-i18next";

export default function PickerLoadError({ refetch, message }: { refetch: () => Promise<unknown>; message?: string }) {
  const { t } = useTranslation();
  return (
    <Flex wrap align="center" gap={4}>
      <Typography.Text type="danger" role="status">
        {message ?? t("picker.optionsUnavailable")}
      </Typography.Text>
      <Button type="link" size="small" onClick={() => void refetch()}>
        {t("common.retry")}
      </Button>
    </Flex>
  );
}

export function CompactPicker({
  children,
  refetch,
  retrying,
}: {
  children: ReactElement<AriaAttributes>;
  refetch?: (() => Promise<unknown>) | undefined;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  const { errors } = Form.Item.useStatus();
  const descriptionId = useId();
  const message = refetch ? (
    <>
      {errors[0]} {t("picker.optionsUnavailable")}
    </>
  ) : (
    errors[0]
  );
  const hasMessage = Boolean(message);
  const control = hasMessage ? cloneElement(children, { "aria-describedby": descriptionId }) : children;
  return (
    <Flex align="center" gap={4}>
      <Tooltip title={message} trigger={["hover", "focus"]}>
        <div style={{ flex: 1, minWidth: 0 }}>{control}</div>
      </Tooltip>
      {hasMessage && (
        <span id={descriptionId} className="app-sr-only">
          {message}
        </span>
      )}
      {refetch && (
        <Tooltip title={t("picker.retryOptions")} trigger={["hover", "focus"]}>
          <Button
            type="text"
            size="small"
            danger
            icon={<ReloadOutlined aria-hidden />}
            aria-label={t("picker.retryOptions")}
            {...(retrying === undefined ? {} : { loading: retrying })}
            onClick={() => void refetch()}
          />
        </Tooltip>
      )}
    </Flex>
  );
}
