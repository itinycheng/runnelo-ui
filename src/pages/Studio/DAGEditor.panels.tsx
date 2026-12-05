import { Button, Flex, Tooltip, Typography } from "antd";
import { ArrowLeftOutlined, SaveOutlined, UnorderedListOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

interface DAGToolbarProps {
  embedded: boolean;
  workflowPath: string;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  dirty: boolean;
  taskListOpen: boolean;
  onToggleTaskList: () => void;
  addExistingTask?: ReactNode;
}

function BackToStudio() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <Tooltip trigger={["hover", "focus"]} title={t("common.back")}>
      <Button
        type="text"
        size="small"
        icon={<ArrowLeftOutlined aria-hidden />}
        aria-label={t("common.back")}
        onClick={() => navigate("/studio")}
      />
    </Tooltip>
  );
}

export function DAGToolbar({
  embedded,
  workflowPath,
  onSave,
  saving,
  canSave,
  dirty,
  taskListOpen,
  onToggleTaskList,
  addExistingTask,
}: DAGToolbarProps) {
  const { t } = useTranslation();

  return (
    <Flex wrap align="center" gap={8} className="workflow-editor-header">
      {!embedded && <BackToStudio />}
      <Flex align="center" gap={8} className="workflow-editor-context">
        <Typography.Text strong className="workflow-editor-name" title={workflowPath}>
          {workflowPath}
        </Typography.Text>
        <Typography.Text type="secondary" role="status">
          {dirty && t("studioClose.canvasUnsaved")}
        </Typography.Text>
      </Flex>
      <Flex wrap align="center" gap={4} className="workflow-editor-actions">
        {addExistingTask}
        <Tooltip trigger={["hover", "focus"]} title={t("dag.taskList")}>
          <Button
            type="text"
            size="small"
            className="studio-panel-toggle"
            icon={<UnorderedListOutlined aria-hidden />}
            aria-label={t("dag.taskList")}
            aria-pressed={taskListOpen}
            onClick={onToggleTaskList}
          />
        </Tooltip>
        <Button
          type={dirty && canSave ? "primary" : "default"}
          size="small"
          icon={<SaveOutlined aria-hidden />}
          loading={saving}
          disabled={!canSave}
          onClick={onSave}
        >
          {t("dag.saveCanvas")}
        </Button>
      </Flex>
    </Flex>
  );
}
