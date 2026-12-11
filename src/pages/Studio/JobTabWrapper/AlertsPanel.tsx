import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import type { FormListFieldData } from "antd";
import { Button, Form, Select, Space } from "antd";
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

/** One JobFlow.alerts row: alert select + trigger-statuses multi-select. */
function AlertRow({ field, alertOptions, t, onRemove }: AlertRowProps) {
  return (
    <Space align="baseline" style={{ display: "flex", marginBottom: 8 }}>
      <Form.Item
        name={[field.name, "alertId"]}
        rules={[{ required: true, message: t("sidePanel.alertSelectRequired") }]}
        style={{ marginBottom: 0 }}
      >
        <Select placeholder={t("sidePanel.selectAlert")} options={alertOptions} style={{ minWidth: 140 }} />
      </Form.Item>
      <Form.Item name={[field.name, "statuses"]} style={{ marginBottom: 0 }}>
        <Select
          mode="multiple"
          placeholder={t("sidePanel.alertStatuses")}
          options={enumOptions(EXECUTION_STATUSES, "ExecutionStatus", t)}
          style={{ minWidth: 160 }}
        />
      </Form.Item>
      <MinusCircleOutlined onClick={onRemove} />
    </Space>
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
