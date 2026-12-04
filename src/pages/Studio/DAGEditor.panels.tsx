import { Button, Flex, Tooltip, Typography } from "antd";
import { ArrowLeftOutlined, SaveOutlined, UnorderedListOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

interface DAGToolbarProps {
  embedded: boolean;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  dirty: boolean;
  taskListOpen: boolean;
  onToggleTaskList: () => void;
  addExistingTask?: ReactNode;
}

export function DAGToolbar({
  embedded,
  onSave,
  saving,
  canSave,
  dirty,
  taskListOpen,
  onToggleTaskList,
  addExistingTask,
}: DAGToolbarProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <Flex
      wrap
      align="center"
      className="workflow-canvas-toolbar"
      style={{
        background: "var(--ant-color-bg-elevated)",
        padding: "4px 6px",
        boxShadow: "var(--ant-box-shadow-tertiary)",
        borderRadius: "var(--ant-border-radius)",
      }}
    >
      {!embedded && (
        <Tooltip title={t("common.back")}>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate("/studio")} />
        </Tooltip>
      )}
      <Tooltip title={t("dag.saveFlow")}>
        <Button type="text" icon={<SaveOutlined aria-hidden />} loading={saving} disabled={!canSave} onClick={onSave}>
          {t("dag.saveCanvas")}
        </Button>
      </Tooltip>
      {dirty && (
        <Typography.Text type="secondary" className="app-meta-text">
          {t("studioClose.canvasUnsaved")}
        </Typography.Text>
      )}
      {addExistingTask}
      <Tooltip title={t("dag.taskList")}>
        <Button type={taskListOpen ? "primary" : "text"} icon={<UnorderedListOutlined />} onClick={onToggleTaskList} />
      </Tooltip>
    </Flex>
  );
}
