import { useState } from "react";
import { Button, Empty, Tabs, Tooltip } from "antd";
import { DownOutlined, UpOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";

export default function TaskEditorOutput({ showResults }: { showResults: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = t(open ? "taskEditor.collapseOutput" : "taskEditor.expandOutput");
  const views = ["logs", ...(showResults ? ["results"] : []), "runs"];
  const items = views.map((key) => ({
    key,
    label: t(`taskEditor.output.${key}`),
    children: open ? (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("taskEditor.outputUnavailable")} />
    ) : null,
  }));

  return (
    <Tabs
      size="small"
      className={open ? "task-editor-output" : "task-editor-output task-editor-output-collapsed"}
      items={items}
      styles={{ indicator: { background: "var(--ant-color-border)" } }}
      onTabClick={() => setOpen(true)}
      tabBarExtraContent={
        <Tooltip trigger={["hover", "focus"]} title={label}>
          <Button
            type="text"
            aria-label={label}
            aria-expanded={open}
            icon={open ? <DownOutlined aria-hidden /> : <UpOutlined aria-hidden />}
            onClick={() => setOpen((wasOpen) => !wasOpen)}
          />
        </Tooltip>
      }
    />
  );
}
