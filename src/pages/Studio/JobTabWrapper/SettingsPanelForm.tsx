import { Alert, Button, Flex, Form, Spin } from "antd";
import { type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";

import { type SettingsSection, useSettingsDraft } from "./useSettingsDraft";

export interface SettingsPanelProps {
  nodeId: string;
  onSaveFailed?: () => void;
}

const saveLabels = {
  schedule: "sidePanel.saveSchedule",
  params: "sidePanel.saveParameters",
  alerts: "sidePanel.saveAlerts",
} as const;

export default function SettingsPanelForm({
  nodeId,
  section,
  onSaveFailed,
  children,
}: SettingsPanelProps & { section: SettingsSection; children: ReactNode }) {
  const { t } = useTranslation();
  const formId = useId();
  const draft = useSettingsDraft(nodeId, section, onSaveFailed);
  return (
    <Spin spinning={draft.loading}>
      {draft.contextHolder}
      {draft.loadFailed && (
        <Alert
          type="error"
          title={t("sidePanel.settingsLoadFailed")}
          action={
            <Button type="text" size="small" onClick={draft.retry}>
              {t("common.retry")}
            </Button>
          }
        />
      )}
      <Form
        name={formId}
        form={draft.form}
        layout="vertical"
        size="small"
        disabled={!draft.canSave}
        onValuesChange={draft.onChange}
      >
        {children}
        <Flex justify="end" style={{ marginTop: 8 }}>
          <Button
            type="text"
            size="small"
            style={{ fontWeight: 400 }}
            loading={draft.saving}
            disabled={!draft.saveEnabled}
            onClick={() => void draft.save()}
          >
            {t(saveLabels[section])}
          </Button>
        </Flex>
      </Form>
    </Spin>
  );
}
