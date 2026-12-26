import { ColumnHeightOutlined, ColumnWidthOutlined, SaveOutlined, UnorderedListOutlined } from "@ant-design/icons";
import { Button, Flex, Tooltip, Typography } from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { DagLayoutDirection } from "./dagLayout";

interface DAGToolbarProps {
  workflowPath: string;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  dirty: boolean;
  taskListOpen: boolean;
  onToggleTaskList: () => void;
  onAutoArrange: (direction?: DagLayoutDirection) => void;
  canAutoArrange: boolean;
  layoutDirection: DagLayoutDirection;
  addExistingTask?: ReactNode;
}

interface CanvasControlsProps {
  layoutDirection: DagLayoutDirection;
  canAutoArrange: boolean;
  taskListOpen: boolean;
  onAutoArrange: (direction?: DagLayoutDirection) => void;
  onToggleTaskList: () => void;
  label: string;
  topBottomLabel: string;
  leftRightLabel: string;
  taskListLabel: string;
}

function CanvasControls({
  layoutDirection,
  canAutoArrange,
  taskListOpen,
  onAutoArrange,
  onToggleTaskList,
  label,
  topBottomLabel,
  leftRightLabel,
  taskListLabel,
}: CanvasControlsProps) {
  return (
    <Flex gap={0} role="group" aria-label={label} className="workflow-canvas-controls">
      <Tooltip trigger={["hover", "focus"]} title={topBottomLabel}>
        <Button
          type="text"
          size="small"
          className="studio-panel-toggle"
          icon={<ColumnHeightOutlined aria-hidden />}
          aria-label={topBottomLabel}
          aria-pressed={layoutDirection === "TB"}
          disabled={!canAutoArrange}
          onClick={() => {
            onAutoArrange("TB");
          }}
        />
      </Tooltip>
      <Tooltip trigger={["hover", "focus"]} title={leftRightLabel}>
        <Button
          type="text"
          size="small"
          className="studio-panel-toggle"
          icon={<ColumnWidthOutlined aria-hidden />}
          aria-label={leftRightLabel}
          aria-pressed={layoutDirection === "LR"}
          disabled={!canAutoArrange}
          onClick={() => {
            onAutoArrange("LR");
          }}
        />
      </Tooltip>
      <Tooltip trigger={["hover", "focus"]} title={taskListLabel}>
        <Button
          type="text"
          size="small"
          className="studio-panel-toggle"
          icon={<UnorderedListOutlined aria-hidden />}
          aria-label={taskListLabel}
          aria-pressed={taskListOpen}
          onClick={onToggleTaskList}
        />
      </Tooltip>
    </Flex>
  );
}

export function DAGToolbar({
  workflowPath,
  onSave,
  saving,
  canSave,
  dirty,
  taskListOpen,
  onToggleTaskList,
  onAutoArrange,
  canAutoArrange,
  layoutDirection,
  addExistingTask,
}: DAGToolbarProps) {
  const { t } = useTranslation();

  return (
    <Flex wrap align="center" gap={8} className="workflow-editor-header">
      <Flex align="center" gap={8} className="workflow-editor-context">
        <Typography.Text className="workflow-editor-name" title={workflowPath}>
          {workflowPath}
        </Typography.Text>
        <Typography.Text type="secondary" role="status">
          {dirty && t("studioClose.canvasUnsaved")}
        </Typography.Text>
      </Flex>
      <Flex wrap align="center" gap={4} className="workflow-editor-actions">
        {addExistingTask}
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
      <CanvasControls
        layoutDirection={layoutDirection}
        canAutoArrange={canAutoArrange}
        taskListOpen={taskListOpen}
        onAutoArrange={onAutoArrange}
        onToggleTaskList={onToggleTaskList}
        label={t("dag.canvasControls")}
        topBottomLabel={t("dag.layoutTopBottom")}
        leftRightLabel={t("dag.layoutLeftRight")}
        taskListLabel={t("dag.taskList")}
      />
    </Flex>
  );
}
