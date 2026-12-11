import { Flex, Form, Typography } from "antd";
import { useTranslation } from "react-i18next";

import { KeyValueEditor } from "@/components/form";

import SettingsPanelForm, { type SettingsPanelProps } from "./SettingsPanelForm";

/** Workflow-level parameters (JobFlow.params) as a key/value map. */
export default function ParamsPanel(props: SettingsPanelProps) {
  const { t } = useTranslation();
  return (
    <SettingsPanelForm section="params" {...props}>
      <Flex vertical gap={12}>
        <Typography.Text type="secondary">{t("sidePanel.paramsDescription")}</Typography.Text>
        <Form.Item name="params">
          <KeyValueEditor />
        </Form.Item>
      </Flex>
    </SettingsPanelForm>
  );
}
