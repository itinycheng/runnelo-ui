import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { FormListFieldData } from "antd";
import { Button, Flex, Form, Select } from "antd";
import type { TFunction } from "i18next";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { getAllAlertRules } from "@/api/alert";
import { enumOptions, EXECUTION_STATUSES } from "@/constants/enums";

import SettingsPanelForm, { type SettingsPanelProps } from "./SettingsPanelForm";

interface AlertRowProps {
  field: FormListFieldData;
  alertOptions: { label: string; value: number }[];
  t: TFunction;
  onRemove: () => void;
}

const fieldStyle = { flex: 1, minWidth: 0, marginBottom: 0 };

/** One JobFlow.alerts row: alert select + trigger-statuses multi-select. */
function AlertRow({ field, alertOptions, t, onRemove }: AlertRowProps) {
  return (
    <Flex align="start" gap="small" style={{ marginBottom: "var(--ant-margin-xs)" }}>
      <Form.Item
        name={[field.name, "alertId"]}
        rules={[{ required: true, message: t("sidePanel.alertSelectRequired") }]}
        style={fieldStyle}
      >
        <Select placeholder={t("sidePanel.selectAlert")} options={alertOptions} />
      </Form.Item>
      <Form.Item name={[field.name, "statuses"]} style={fieldStyle}>
        <Select
          mode="multiple"
          placeholder={t("sidePanel.alertStatuses")}
          options={enumOptions(EXECUTION_STATUSES, "ExecutionStatus", t)}
        />
      </Form.Item>
      <Button type="text" icon={<DeleteOutlined />} aria-label={t("common.delete")} onClick={onRemove} />
    </Flex>
  );
}

/** Alert bindings for a workflow (JobFlow.alerts): each row = one alert + the statuses that trigger it. */
export default function AlertsPanel(props: SettingsPanelProps) {
  const { t } = useTranslation();
  const [alertOptions, setAlertOptions] = useState<{ label: string; value: number }[]>([]);

  useEffect(() => {
    let active = true;
    void getAllAlertRules().then(
      (rules) => {
        if (active) setAlertOptions(rules.map((r) => ({ label: `${r.name}(${r.type})`, value: r.id })));
      },
      () => {
        /* The request layer reports the error. */
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <SettingsPanelForm section="alerts" {...props}>
      <Form.List name="alerts">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => (
              <AlertRow
                key={field.key}
                field={field}
                alertOptions={alertOptions}
                t={t}
                onRemove={() => {
                  remove(field.name);
                }}
              />
            ))}
            <Button
              type="dashed"
              size="small"
              onClick={() => {
                add({ alertId: undefined, statuses: [] });
              }}
              icon={<PlusOutlined />}
              block
            >
              {t("sidePanel.addAlert")}
            </Button>
          </>
        )}
      </Form.List>
    </SettingsPanelForm>
  );
}
