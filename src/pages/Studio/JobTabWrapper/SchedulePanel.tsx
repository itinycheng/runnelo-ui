import { Form, Input, InputNumber, Select, Switch } from "antd";
import { useTranslation } from "react-i18next";

import { DurationInput } from "@/components/form";
import { enumOptions, TIMEOUT_STRATEGIES } from "@/constants/enums";

import CronPreview from "./CronPreview";
import SettingsPanelForm, { type SettingsPanelProps } from "./SettingsPanelForm";

/** Schedule settings for a workflow (JobFlow): cron, parallelism, timeout, priority. */
function ScheduleFields() {
  const { t } = useTranslation();
  const cron = Form.useWatch("cronExpr") as string | undefined;
  const timeoutEnabled = Form.useWatch(["timeout", "enable"]) as boolean | undefined;

  return (
    <>
      <Form.Item name="cronExpr" label={t("sidePanel.cronExpression")}>
        <Input placeholder="0 0 * * * ?" />
      </Form.Item>
      <CronPreview expression={cron ?? ""} />
      <Form.Item name={["config", "parallelism"]} label={t("sidePanel.parallelism")}>
        <InputNumber min={1} style={{ width: "100%" }} />
      </Form.Item>
      <Form.Item name="priority" label={t("sidePanel.priority")}>
        <InputNumber min={0} style={{ width: "100%" }} />
      </Form.Item>
      <Form.Item name={["timeout", "enable"]} label={t("sidePanel.timeoutEnable")} valuePropName="checked">
        <Switch />
      </Form.Item>
      {timeoutEnabled === true && (
        <>
          <Form.Item name={["timeout", "strategies"]} label={t("sidePanel.timeoutStrategies")}>
            <Select mode="multiple" options={enumOptions(TIMEOUT_STRATEGIES, "TimeoutStrategy", t)} />
          </Form.Item>
          <Form.Item name={["timeout", "threshold"]} label={t("sidePanel.timeoutThreshold")}>
            <DurationInput />
          </Form.Item>
        </>
      )}
    </>
  );
}

export default function SchedulePanel(props: SettingsPanelProps) {
  return (
    <SettingsPanelForm section="schedule" {...props}>
      <ScheduleFields />
    </SettingsPanelForm>
  );
}
